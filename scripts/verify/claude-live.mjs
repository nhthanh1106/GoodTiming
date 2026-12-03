import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { buildServer } from '../../apps/backend/dist/server.js';
if(!process.env.ANTHROPIC_API_KEY || !process.env.ANTHROPIC_MODEL) {
  console.error('NOT RUN: configure ANTHROPIC_API_KEY and ANTHROPIC_MODEL in local .env. No live Claude verification is claimed.');process.exit(2);
}
const app=buildServer(':memory:');
const call=async(path,payload)=>{const r=await app.inject({method:payload?'POST':'GET',url:'/assistant/A'+path,payload});assert.equal(r.statusCode,200,r.body);return r.json();};
try{
  const before=await call('');
  const text=await call('/understand',{text:'Lan nói sẽ trả lại tôi 250 nghìn vào ngày mai vì hôm nay tôi ứng tiền ăn giúp Lan.',consent:true});
  assert.ok(text.proposals.some(p=>p.extractionProvider==='claude'&&p.amount===250000));
  const image=await call('/understand',{filename:'synthetic-debt-chat.png',dataUrl:'data:image/png;base64,'+readFileSync('tests/fixtures/debt-chat.png').toString('base64'),selfName:'An',consent:true});
  assert.ok(image.proposals.some(p=>p.source==='screenshot'&&p.extractionProvider==='claude'&&p.imageHash));
  assert.equal(image.balance,before.balance);assert.deepEqual(image.events,before.events);
  const salary=await call('/salary/receive',{amount:1000000,key:'synthetic-live-salary'});
  const narration=await call('/narration',{kind:'salary',id:salary.salaryCalls[0].id});assert.equal(narration.factualText,salary.salaryCalls[0].message);
  mkdirSync('reports/claude-upgrade',{recursive:true});writeFileSync('reports/claude-upgrade/live-verification.json',JSON.stringify({status:'PASSED',model:process.env.ANTHROPIC_MODEL,scope:'Live Claude API with synthetic in-memory account, natural text, original synthetic PNG, narration',textProposals:text.proposals.length,imageProposals:image.proposals.filter(p=>p.source==='screenshot').length,amountsAndEventsUnchangedBeforeExplicitSalary:true,checkedAt:new Date().toISOString()},null,2)+'\n');
  console.log('PASS live Claude text, image, narration; synthetic data only.');
}finally{await app.close();}
