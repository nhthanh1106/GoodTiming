import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildServer } from '../apps/backend/dist/server.js';
import { createClaudeClient } from '../apps/backend/dist/cashflow-claude.js';
import { newLearningModel, predictImpulse, updateLearning } from '../apps/backend/dist/cashflow-learning.js';

const natural = 'Hôm qua mình ứng giúp Lan 250 nghìn, mai Lan gửi lại.';
const candidate = { title:'Lan trả tiền ứng',debtor:'Lan',creditor:'mình',amount:250000,date:'2026-12-04',sourceSpan:natural,uncertain:false };
function client(reply = {debts:[candidate]}, status = 200) {
  const calls=[];
  const ai=createClaudeClient({apiKey:'test-only-key',model:'test-vision-model',fetch:async(url,options)=>{
    assert.equal(url,'https://api.anthropic.com/v1/messages');assert.equal(options.redirect,'error');
    calls.push(JSON.parse(options.body));
    return new Response(JSON.stringify({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(reply)}]}),{status});
  }});
  return {ai,calls};
}
async function fixture(t, ai) {
  const app=buildServer(':memory:',[],ai);await app.ready();t.after(()=>app.close());
  const call=async(method,path='',payload,status=200)=>{
    const res=await app.inject({method,url:'/assistant/A'+path,payload});assert.equal(res.statusCode,status,res.body);return res.json();
  };return {app,call};
}
test('AI-01 natural language uses real Claude request contract; proposals only, no ledger mutation',async t=>{
  const {ai,calls}=client();const {call}=await fixture(t,ai);const before=await call('GET');
  const after=await call('POST','/understand',{text:natural,consent:true});
  assert.equal(calls.length,1);assert.equal(calls[0].output_config.format.type,'json_schema');
  assert.match(calls[0].messages[0].content[0].text,/ứng giúp Lan/);
  const p=after.proposals[0];assert.equal(p.extractionProvider,'claude');assert.equal(p.extractionModel,'test-vision-model');
  assert.equal(p.amount,250000);assert.equal(p.direction,'in');assert.equal(p.party,'Lan');assert.equal(p.status,'pending');
  assert.equal(after.balance,before.balance);assert.deepEqual(after.events,before.events);
  const again=await call('POST','/understand',{text:natural,consent:true});assert.equal(again.proposals.length,1);
});
test('AI-02 consent/invalid input/unknown account rejected before any network call',async t=>{
  const {ai,calls}=client();const {app,call}=await fixture(t,ai);
  assert.equal((await call('POST','/understand',{text:natural},400)).code,'CLOUD_CONSENT_REQUIRED');
  await call('POST','/understand',{text:'x'.repeat(8001),consent:true},400);
  await call('POST','/understand',{text:natural,dataUrl:'x',consent:true},400);
  const missing=await app.inject({method:'POST',url:'/assistant/missing/understand',payload:{text:natural,consent:true}});assert.equal(missing.statusCode,404);
  assert.equal(calls.length,0);
});
test('AI-03 missing configuration and upstream failure are explicit; no regex fallback or writes',async t=>{
  let count=0;const missing=createClaudeClient({apiKey:'',model:'',fetch:async()=>{count++;throw Error('Must not call');}});
  const {call}=await fixture(t,missing);assert.equal((await call('GET','/ai/status')).configured,false);
  assert.equal((await call('POST','/understand',{text:natural,consent:true},503)).code,'CLAUDE_NOT_CONFIGURED');assert.equal(count,0);
  assert.equal((await call('GET')).proposals.length,0);
  const {ai}=client({},429);await assert.rejects(ai.extract({text:natural,today:'2026-12-03',selfName:''}),e=>e.code==='CLAUDE_UPSTREAM'&&e.status===429);
});
test('AI-04 malformed/invented quotation/date/amount/extra fields cannot enter proposals',async t=>{
  for(const patch of [{amount:-1},{amount:Number.MAX_SAFE_INTEGER+1},{date:'2026-02-31'},{sourceSpan:'invented quotation'},{uncertain:'no'},{tool:'transfer'}]){
    const {ai}=client({debts:[{...candidate,...patch}]});const {call}=await fixture(t,ai);
    assert.equal((await call('POST','/understand',{text:natural,consent:true},502)).code,'CLAUDE_INVALID_OUTPUT');
    assert.equal((await call('GET')).proposals.length,0);
  }
});
test('AI-05 vision sends actual validated image bytes, never OCR text; first-person screenshot stays unknown',async t=>{
  const {ai,calls}=client();const {call}=await fixture(t,ai);
  const bytes=readFileSync('tests/fixtures/debt-chat.png');
  const after=await call('POST','/understand',{dataUrl:'data:image/png;base64,'+bytes.toString('base64'),filename:'any.png',selfName:'mình',consent:true});
  const image=calls[0].messages[0].content[0];assert.equal(image.type,'image');assert.equal(image.source.media_type,'image/png');
  assert.ok(Buffer.from(image.source.data,'base64').length>1000);assert.equal(after.proposals[0].direction,null);
  assert.match(after.proposals[0].imageHash,/^[a-f0-9]{64}$/);assert.equal(after.balance,1000000);
  await call('POST','/understand',{dataUrl:'data:image/png;base64,YmFk',filename:'bad.png',consent:true},400);assert.equal(calls.length,1);
});
test('AI-06 ambiguous/already-paid output and other ownership remain reviewable unknowns',async t=>{
  const {ai}=client({debts:[{...candidate,uncertain:true}]});const {call}=await fixture(t,ai);
  const s=await call('POST','/understand',{text:natural,selfName:'An',consent:true});
  assert.equal(s.proposals[0].direction,null);assert.ok(s.proposals[0].missingFields.includes('direction'));assert.equal(s.events.length,2);
});
test('AI-07 narration preserves exact calculated fact block and does not change funds or assessment',async t=>{
  const {ai}=client({opening:'Mình cùng nhìn lại nhé.',closing:'Bạn có thể cân nhắc thêm.'});const {call}=await fixture(t,ai);
  const s=await call('POST','/salary/receive',{amount:3000000,key:'ai-salary'}),c=s.salaryCalls[0];
  const value=await call('POST','/narration',{kind:'salary',id:c.id});assert.equal(value.factualText,c.message);assert.ok(value.text.includes(c.message));
  const p=await call('POST','/purchases/preview',{title:'Áo',amount:450000,context:{source:'livestream',decisionSeconds:10,recentOrders:3,hour:1}});
  const brake=await call('POST','/narration',{kind:'brake',id:p.id});assert.equal(brake.factualText,p.assessment.consequence);
  const after=await call('GET');assert.equal(after.balance,s.balance);assert.deepEqual(after.purchases[0].assessment,p.assessment);
});
test('AI-08 stale narration is rejected after user closes a checkout during the API call',async t=>{
  let release,started;const ready=new Promise(r=>{started=r;});
  const ai=createClaudeClient({apiKey:'test',model:'test',fetch:async()=>{started();await new Promise(r=>{release=r;});return new Response(JSON.stringify({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({opening:'Cùng xem lại nhé.',closing:'Bạn tự quyết định nhé.'})}]}));}});
  const {call}=await fixture(t,ai);const p=await call('POST','/purchases/preview',{title:'Áo',amount:10000,context:{source:'normal'}});
  const pending=call('POST','/narration',{kind:'brake',id:p.id},409);await ready;
  await call('POST','/purchases/'+p.id+'/decision',{choice:'cancel',assessmentId:p.assessment.id,key:'ai-cancel'});release();assert.equal((await pending).code,'STALE_NARRATION');
});
test('ML-09 four wallet signals derive from persisted salary/spend/installments, cannot be supplied by client',async t=>{
  const {ai}=client();const {call}=await fixture(t,ai);
  await call('POST','/salary/receive',{amount:1000000,key:'ml-salary'});
  await call('POST','/events/batch',{kind:'installments',title:'Laptop',total:900000,date:'2026-12-03',count:3});
  let p=await call('POST','/purchases/preview',{title:'Áo',amount:200000,context:{source:'normal'}});
  assert.equal(Object.keys(p.assessment.impulseFeatures).length,9);assert.ok(p.assessment.impulseFeatures.salaryRecency>.99);
  assert.equal(p.assessment.impulseFeatures.amountBalanceRatio,.1);assert.ok(p.assessment.impulseFeatures.installmentPressure>0);
  await call('POST','/purchases/'+p.id+'/decision',{choice:'buy',assessmentId:p.assessment.id,key:'ml-buy'});
  p=await call('POST','/purchases/preview',{title:'Mũ',amount:100000,context:{source:'normal'}});assert.ok(p.assessment.impulseFeatures.recentSpendRatio>0);
  await call('POST','/purchases/preview',{title:'Mũ',amount:100000,context:{source:'normal',salaryRecency:1}},400);
});
test('ML-10 stronger bounded updates expose actual before/after 0-100 scores without faking slide numbers',()=>{
  const model=newLearningModel(),context={source:'livestream',decisionSeconds:10,recentOrders:3,hour:1};
  const before=predictImpulse(context,model);updateLearning(model,before.features,0,.8,'explicit-useful','useful');
  const after=predictImpulse(context,model);assert.ok(after.score<before.score-5);assert.equal(model.lastUpdate.scoreBefore,before.score);assert.equal(model.lastUpdate.scoreAfter,after.score);
  const once=structuredClone(model);updateLearning(model,before.features,0,.8,'explicit-useful','duplicate');assert.deepEqual(model,once);
});
