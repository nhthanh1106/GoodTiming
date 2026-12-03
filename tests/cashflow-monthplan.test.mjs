import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { buildServer } from '../apps/backend/dist/server.js';

const high = { source: 'livestream', decisionSeconds: 12, recentOrders: 4, hour: 1 };
async function fixture(t, database = ':memory:') {
  const app = buildServer(database); await app.ready(); t.after(() => app.close());
  const call = async (method, path = '', payload) => {
    const response = await app.inject({ method, url: '/assistant/A' + path, payload });
    assert.equal(response.statusCode, 200, response.body); return response.json();
  };
  return { app, call };
}

test('MP-01 deleting an obligation cannot erase the opening-month comparison', async t => {
  const { call } = await fixture(t), initial = await call('GET');
  const rent = initial.events.find(row => row.title === 'Tiền phòng');
  const state = await call('DELETE', '/events/' + rent.id);
  assert.equal(state.monthPlan.revision, initial.monthPlan.revision);
  assert.deepEqual(state.monthPlan.events, initial.monthPlan.events);
  const purchase = await call('POST', '/purchases/preview', { title: 'Áo', amount: 450000, context: high });
  assert.equal(purchase.assessment.after.shortage, null, 'current calendar has no rent after deletion');
  assert.equal(purchase.assessment.monthPlanAfter.shortage.amount, 350000, 'opening plan still contains original rent');
  assert.equal(purchase.assessment.financialBand, 'broken');
  assert.equal(purchase.assessment.intervention, 'red');
  assert.match(purchase.assessment.consequence, /Theo lịch đầu kỳ/);
});

test('MP-02 a paid opening-month obligation is excluded instead of charged twice', async t => {
  const { call } = await fixture(t), initial = await call('GET');
  const rent = initial.events.find(row => row.title === 'Tiền phòng');
  const state = await call('POST', '/events/' + rent.id + '/settle', { key: 'paid-opening-rent' });
  assert.equal(state.balance, 100000);
  const purchase = await call('POST', '/purchases/preview', { title: 'Sách', amount: 50000, context: { source: 'planned', hour: 10 } });
  assert.equal(purchase.assessment.monthPlanBefore.shortage, null);
  assert.equal(purchase.assessment.monthPlanAfter.shortage, null);
  assert.equal(purchase.assessment.monthPlanAfter.days.at(-1).closing, 50000);
  assert.ok(purchase.assessment.monthPlanBefore.days.every(day => day.events.every(row => row.id !== rent.id)));
});

test('MP-03 opening-month schedule survives edits and a backend restart', async t => {
  const prefix = resolve(tmpdir(), 'mam-month-plan-'), directory = mkdtempSync(prefix), database = join(directory, 'wallet.sqlite');
  t.after(() => { assert.ok(resolve(directory).startsWith(prefix)); rmSync(directory, { recursive: true, force: true }); });
  const first = await fixture(t, database), initial = await first.call('GET');
  const rent = initial.events.find(row => row.title === 'Tiền phòng');
  await first.call('PATCH', '/events/' + rent.id, { amount: 500000 });
  await first.app.close();
  const second = await fixture(t, database), restored = await second.call('GET');
  assert.deepEqual(restored.monthPlan, initial.monthPlan);
  assert.equal(restored.events.find(row => row.id === rent.id).amount, 500000);
  const purchase = await second.call('POST', '/purchases/preview', { title: 'Đơn mới', amount: 200000, context: high });
  assert.equal(purchase.assessment.after.shortage, null);
  assert.equal(purchase.assessment.monthPlanAfter.shortage.amount, 100000);
  assert.equal(purchase.assessment.monthPlanRevision, initial.monthPlan.revision);
  await second.app.close();
});

test('MP-04 planned item compares actual price/date and replaces the original once', async t => {
  const { call } = await fixture(t), initial = await call('GET');
  const rent = initial.events.find(row => row.title === 'Tiền phòng');
  const purchase = await call('POST', '/purchases/preview', { title: 'Trả phòng sớm', amount: 950000, plannedEventId: rent.id, context: { source: 'planned', hour: 10 } });
  const comparison = purchase.assessment.monthPlanDifference;
  assert.equal(comparison.plannedAmount, 900000); assert.equal(comparison.priceDelta, 50000);
  assert.equal(comparison.plannedDate, rent.date); assert.equal(comparison.daysEarlier, 3);
  assert.equal(purchase.assessment.monthPlanAfter.days.at(-1).closing, 50000);
  assert.ok(purchase.assessment.monthPlanAfter.days.every(day => day.events.every(row => row.id !== rent.id)));
});

test('MP-05 explicit sample scenario switch starts a fresh sample comparison without changing wallet funds', async t => {
  const { call } = await fixture(t), initial = await call('GET');
  const state = await call('POST', '/scenario', { name: 'comfortable' });
  assert.equal(state.balance, initial.balance);
  assert.ok(state.monthPlan.revision > initial.monthPlan.revision);
  assert.deepEqual(state.monthPlan.events, state.events);
  assert.ok(state.monthPlan.events.every(row => row.title !== 'Tiền phòng'));
  const purchase = await call('POST', '/purchases/preview', { title: 'Áo', amount: 450000, context: high });
  assert.equal(purchase.assessment.financialBand, 'safe'); assert.equal(purchase.assessment.intervention, 'gentle');
});

test('MP-06 proper Minh is a person name, accented mình is a first-person pronoun', async t => {
  const { call } = await fixture(t);
  const state = await call('POST', '/extract', { text: 'Minh nợ tôi 200k ngày 05/12/2026; tôi nợ Minh 150k ngày 07/12/2026; mình nợ Lan 50k ngày 08/12/2026' });
  const [incoming, outgoing, pronoun] = state.proposals;
  assert.equal(incoming.direction, 'in'); assert.equal(incoming.party, 'Minh'); assert.equal(incoming.amount, 200000);
  assert.equal(outgoing.direction, 'out'); assert.equal(outgoing.party, 'Minh');
  assert.equal(pronoun.direction, 'out'); assert.equal(pronoun.party, 'Lan');
  assert.equal(state.balance, 1000000); assert.equal(state.events.filter(row => row.source === 'chat').length, 0);
});
