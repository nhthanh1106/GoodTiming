import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildServer } from '../apps/backend/dist/server.js';
import { assessPurchase } from '../apps/backend/dist/cashflow-engine.js';
import { newLearningModel, predictImpulse, updateLearning } from '../apps/backend/dist/cashflow-learning.js';

const plan = { today: '2026-12-03', payday: '2026-12-13', reserve: 0, revision: 1, autoRemind: false };
const rent = { id: 'rent', title: 'Tiền phòng', amount: 900000, direction: 'out', date: '2026-12-06', confirmed: true, source: 'bill', status: 'pending' };
const context = { source: 'livestream', decisionSeconds: 12, recentOrders: 4, hour: 1 };
const low = { source: 'planned', decisionSeconds: 600, recentOrders: 0, hour: 12 };
function modelAt(score) { const m = newLearningModel(); m.bias = Math.log(score / (100 - score)); for (const k in m.weights) m.weights[k] = 0; return m; }
for (const [score, impulse] of [[20, 'low'], [55, 'medium'], [85, 'high']]) {
  for (const [band, balance, amount] of [['safe', 10000000, 450000], ['thin', 1000000, 50000], ['broken', 1000000, 450000]]) {
    test(`UP-01 matrix ${impulse} × ${band}`, () => {
      const a = assessPurchase(balance, plan, [rent], { title: 'Mua hàng', amount, context }, [], modelAt(score));
      const expected = impulse === 'high' && band !== 'safe' ? 'red' : impulse === 'low' && band === 'safe' ? 'pass' : 'gentle';
      assert.equal(a.financialBand, band); assert.equal(a.impulseBand, impulse); assert.equal(a.intervention, expected);
      assert.equal(a.showBrake, expected === 'red'); assert.equal(a.impulseScore, score);
    });
  }
}
test('UP-02 impulse boundaries are exactly 40 and 70; unknown is distinct', () => {
  for (const [score, band] of [[39, 'low'], [40, 'medium'], [69, 'medium'], [70, 'high']]) {
    const a = assessPurchase(1000000, plan, [rent], { title: 'Mua', amount: 450000, context }, [], modelAt(score));
    assert.equal(a.impulseBand, band); assert.equal(a.showBrake, score >= 70);
  }
  const unknown = assessPurchase(1000000, plan, [rent], { title: 'Mua', amount: 450000, context: { source: 'unknown' } });
  assert.equal(unknown.impulseScore, null); assert.equal(unknown.impulseBand, 'unknown'); assert.equal(unknown.intervention, 'gentle');
});
test('UP-03 planned purchase still gets a financial reminder when it breaks rent', () => {
  const a = assessPurchase(1000000, plan, [rent], { title: 'Laptop đã dự tính', amount: 450000, context: low });
  assert.equal(a.financialBand, 'broken'); assert.equal(a.intervention, 'gentle'); assert.equal(a.after.shortage.amount, 350000);
  assert.match(a.consequence, /350[.\s]?000/);
});
test('UP-04 actual model weights change, deduplicate provenance and stay bounded', () => {
  const m = newLearningModel(), untouched = newLearningModel();
  const before = predictImpulse(context, m), initialWeights = structuredClone(m.weights);
  updateLearning(m, before.features, 0, .4, 'feedback-1', 'useful');
  assert.notDeepEqual(m.weights, initialWeights); assert.ok(predictImpulse(context, m).score < before.score);
  const version = m.version;
  updateLearning(m, before.features, 0, .4, 'feedback-1', 'duplicate'); assert.equal(m.version, version);
  assert.deepEqual(untouched.weights, initialWeights);
  for (let i = 0; i < 250; i++) updateLearning(m, before.features, i % 2, .4, 'feedback-' + (i + 2), 'bounded stress');
  assert.ok(m.bias >= -4 && m.bias <= -.2);
  for (const [name, w] of Object.entries(m.weights)) assert.ok(name === 'planned' ? w >= -5 && w <= -.2 : w >= 0 && w <= 4);
});
async function fixture(t) {
  const app = buildServer(':memory:'); await app.ready(); t.after(() => app.close());
  async function call(path = '', payload, account = 'A', method = payload === undefined ? 'GET' : 'POST', status = 200) {
    const r = await app.inject({ method, url: '/assistant/' + account + path, payload });
    assert.equal(r.statusCode, status, r.body); return r.json();
  }
  return { app, call };
}
test('UP-05 salary credited once; call requires answer; lock does not debit or double-count forecast', async t => {
  const { call } = await fixture(t); const before = await call();
  let s = await call('/salary/receive', { amount: 5000000, key: 'salary-one' });
  assert.equal(s.balance, 6000000); assert.equal(s.protectedAmount, 0); assert.equal(s.salaryCalls.length, 1);
  assert.equal(s.salaryCalls[0].status, 'ringing');
  s = await call('/salary/receive', { amount: 5000000, key: 'salary-one' });
  assert.equal(s.balance, 6000000); assert.equal(s.salaryCalls.length, 1);
  const c = s.salaryCalls[0];
  s = await call('/salary/calls/' + c.id + '/action', { action: 'answer' }); assert.equal(s.salaryCalls[0].status, 'answered');
  const id = s.events.find(e => e.title === 'Tiền phòng').id;
  const expectedClosing = s.forecast.days.at(-1).closing;
  s = await call('/pockets/lock', { eventIds: [id], key: 'lock-rent' });
  assert.equal(s.protectedAmount, 900000); assert.equal(s.availableBalance, 5100000); assert.equal(s.balance, 6000000);
  assert.equal(s.forecast.days.at(-1).closing, expectedClosing);
  s = await call('/pockets/lock', { eventIds: [id], key: 'lock-rent' }); assert.equal(s.protectedAmount, 900000);
  assert.equal((await call('', undefined, 'B')).balance, 200000);
  assert.equal(before.balance, 1000000);
});
test('UP-06 protected funds block unrelated spends but the reserved bill can consume its allocation once', async t => {
  const { app, call } = await fixture(t); const initial = await call(); const id = initial.events.find(e => e.title === 'Tiền phòng').id;
  let s = await call('/pockets/lock', { eventIds: [id], key: 'reserve-rent' }); assert.equal(s.availableBalance, 100000);
  const transfer = await app.inject({ method: 'POST', url: '/transfers', headers: { 'idempotency-key': 'try-reserved-transfer' },
    payload: { sender: 'A', recipient: 'B', amount: 200000, note: '' } });
  assert.equal(transfer.statusCode, 409);
  assert.equal(transfer.json().code, 'INSUFFICIENT_BALANCE');
  const p = await call('/purchases/preview', { title: 'Không được dùng tiền nhà', amount: 200000, context });
  await call('/purchases/' + p.id + '/decision', { choice: 'buy', assessmentId: p.assessment.id, key: 'try-reserved-buy' }, 'A', 'POST', 409);
  s = await call('/events/' + id + '/settle', { key: 'pay-reserved-rent' });
  assert.equal(s.balance, 100000); assert.equal(s.protectedAmount, 0); assert.equal(s.availableBalance, 100000);
  assert.equal(s.forecast.days.at(-1).closing, 100000);
  s = await call('/events/' + id + '/settle', { key: 'pay-rent-again' }); assert.equal(s.balance, 100000);
});
test('UP-07 ten-minute hold expires into reconsideration, never buys and can be held again', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-03T05:00:00Z') });
  t.after(() => t.mock.timers.reset());
  const { call } = await fixture(t);
  let p = await call('/purchases/preview', { title: 'Áo', amount: 450000, context });
  let s = await call('/purchases/' + p.id + '/decision', { choice: 'hold', assessmentId: p.assessment.id, key: 'hold-10' });
  let held = s.purchases.find(x => x.id === p.id);
  assert.equal(Date.parse(held.holdUntil) - Date.now(), 600000); assert.equal(held.holdMinutes, 10);
  t.mock.timers.tick(599999); assert.equal((await call()).purchases.find(x => x.id === p.id).reviewDue, false);
  t.mock.timers.tick(1); s = await call(); held = s.purchases.find(x => x.id === p.id);
  assert.equal(held.reviewDue, true); assert.equal(held.status, 'held'); assert.equal(s.balance, 1000000);
  p = await call('/purchases/preview', { title: 'Áo', amount: 450000, context, purchaseId: p.id });
  s = await call('/purchases/' + p.id + '/decision', { choice: 'hold', assessmentId: p.assessment.id, key: 'hold-again' });
  held = s.purchases.find(x => x.id === p.id);
  assert.equal(Date.parse(held.holdUntil) - Date.now(), 600000); assert.equal(held.reviewDue, false); assert.equal(s.balance, 1000000);
});
test('UP-08 buy/cancel learning isolated per account; fault feedback neutral; refund credits exactly once', async t => {
  const { call } = await fixture(t); const initial = await call(); const b = await call('', undefined, 'B');
  const p = await call('/purchases/preview', { title: 'Tai nghe', amount: 450000, context });
  let s = await call('/purchases/' + p.id + '/decision', { choice: 'buy', assessmentId: p.assessment.id, key: 'purchase' });
  assert.equal(s.balance, 550000); assert.ok(s.learningModel.updates > initial.learningModel.updates);
  const version = s.learningModel.version;
  s = await call('/purchases/' + p.id + '/feedback', { kind: 'returned-fault', reason: 'Sản phẩm lỗi' });
  assert.equal(s.learningModel.version, version); assert.equal(s.balance, 550000);
  s = await call('/purchases/' + p.id + '/refund', { key: 'refund-one', reason: 'changed-mind' });
  assert.equal(s.balance, 1000000); assert.ok(s.purchases.find(x => x.id === p.id).refundTransactionId);
  const updates = s.learningModel.updates;
  s = await call('/purchases/' + p.id + '/refund', { key: 'refund-one', reason: 'changed-mind' });
  assert.equal(s.balance, 1000000); assert.equal(s.learningModel.updates, updates);
  assert.deepEqual((await call('', undefined, 'B')).learningModel, b.learningModel);
});
test('UP-09 merchant redirects before debit, returns committed status, rejects public return URLs and other accounts', async t => {
  const { call } = await fixture(t);
  for (const returnUrl of ['https://evil.example/steal', 'http://127.0.0.1.evil.test:48338/', 'javascript:alert(1)']) {
    await call('/merchant/intents', { title: 'Shop', amount: 450000, context, returnUrl }, 'A', 'POST', 400);
  }
  const intent = await call('/merchant/intents', { title: 'Tai nghe', amount: 450000, context, returnUrl: 'http://127.0.0.1:48338/merchant-demo/?account=A' });
  assert.equal((await call()).balance, 1000000); assert.match(intent.paymentUrl, /merchant=/);
  await call('/merchant/intents/' + intent.id, undefined, 'B', 'GET', 404);
  const p = await call('/merchant/intents/' + intent.id + '/open', {});
  assert.equal(p.merchantIntentId, intent.id); assert.equal(p.assessment.intervention, 'red');
  const again = await call('/merchant/intents/' + intent.id + '/open', {}); assert.equal(again.id, p.id);
  await call('/purchases/' + again.id + '/decision', { choice: 'cancel', assessmentId: again.assessment.id, key: 'merchant-cancel' });
  const final = await call('/merchant/intents/' + intent.id);
  assert.equal(final.status, 'cancelled'); assert.equal((await call()).balance, 1000000);
  assert.ok(new URL(final.resultUrl).searchParams.get('intent'));
});
