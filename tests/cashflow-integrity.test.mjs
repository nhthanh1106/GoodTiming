import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildServer } from '../apps/backend/dist/server.js';
import { addDays } from '../apps/backend/dist/cashflow-engine.js';

async function fixture(t) {
  const app = buildServer(':memory:'); await app.ready(); t.after(() => app.close());
  const call = async (method, path, payload, status = 200, account = 'A') => {
    const response = await app.inject({ method, url: '/assistant/' + account + path, payload });
    assert.equal(response.statusCode, status, response.body); return response.json();
  };
  return { app, call };
}
const context = { source: 'livestream', decisionSeconds: 10, recentOrders: 3, hour: 1 };

test('MI-01 merchant amount/context cannot be changed through generic purchase refresh', async t => {
  const { call } = await fixture(t);
  const intent = await call('POST', '/merchant/intents', { title: 'Áo cửa hàng mẫu', amount: 450000, context, returnUrl: 'http://127.0.0.1:48338/merchant-demo/?account=A' });
  const purchase = await call('POST', '/merchant/intents/' + intent.id + '/open', {});
  for (const override of [{ amount: 1 }, { context: { source: 'planned' } }, { title: 'Đơn thay thế' }]) {
    const error = await call('POST', '/purchases/preview', { purchaseId: purchase.id, title: intent.title, amount: intent.amount, context, ...override }, 409);
    assert.equal(error.code, 'MERCHANT_INTENT_MISMATCH');
  }
  const refreshed = await call('POST', '/merchant/intents/' + intent.id + '/open', {});
  assert.equal(refreshed.amount, 450000); assert.equal(refreshed.id, purchase.id);
  const state = await call('GET', ''); assert.equal(state.balance, 1000000);
  assert.equal((await call('GET', '/merchant/intents/' + intent.id)).status, 'pending');
});

test('MI-02 editing a monthly series releases allocations for removed future event IDs', async t => {
  const { call } = await fixture(t);
  let state = await call('POST', '/salary/receive', { amount: 5000000, key: 'integrity-salary' });
  state = await call('PUT', '/plan', { payday: addDays(state.plan.today, 100) });
  const rents = state.events.filter(row => row.source === 'bill' && row.status === 'pending').sort((a,b) => a.date.localeCompare(b.date));
  assert.ok(rents.length >= 3);
  state = await call('POST', '/pockets/lock', { eventIds: rents.map(row => row.id), key: 'reserve-series' });
  assert.equal(state.protectedAmount, rents.length * 900000);
  state = await call('PATCH', '/events/' + rents[0].id, { amount: 800000 });
  assert.equal(state.protectedAmount, 0); assert.equal(state.balance, 6000000);
  assert.ok(state.pocketAllocations.every(allocation => state.events.some(row => row.id === allocation.eventId && row.status === 'pending')));
});

test('MI-03 deleting a future monthly occurrence releases only its remaining series allocations', async t => {
  const { call } = await fixture(t);
  let state = await call('POST', '/salary/receive', { amount: 5000000, key: 'delete-salary' });
  state = await call('PUT', '/plan', { payday: addDays(state.plan.today, 100) });
  const rents = state.events.filter(row => row.source === 'bill' && row.status === 'pending').sort((a,b) => a.date.localeCompare(b.date));
  state = await call('POST', '/pockets/lock', { eventIds: rents.map(row => row.id), key: 'reserve-before-delete' });
  state = await call('DELETE', '/events/' + rents[1].id);
  assert.equal(state.protectedAmount, 900000); assert.equal(state.pocketAllocations[0].eventId, rents[0].id);
  assert.equal(state.balance, 6000000);
});

test('MI-04 incoming transfer cannot overflow recipient safe integer after salary deposit', async t => {
  const { app, call } = await fixture(t);
  const initialB = await call('GET', '', undefined, 200, 'B');
  for (const incoming of initialB.events.filter(row => row.direction === 'in')) await call('DELETE', '/events/' + incoming.id, undefined, 200, 'B');
  await call('POST', '/salary/receive', { amount: Number.MAX_SAFE_INTEGER - 200100, key: 'near-limit-salary' }, 200, 'B');
  const response = await app.inject({ method: 'POST', url: '/transfers', headers: { 'idempotency-key': 'overflow-transfer' }, payload: { sender: 'A', recipient: 'B', amount: 500, note: '' } });
  assert.equal(response.statusCode, 400); assert.equal(response.json().code, 'MONEY_RANGE');
  const accounts = (await app.inject({ method: 'GET', url: '/accounts' })).json();
  assert.equal(accounts.find(row => row.id === 'A').balance, 1000000);
  assert.equal(accounts.find(row => row.id === 'B').balance, Number.MAX_SAFE_INTEGER - 100);
});

test('MI-05 oversized JSON image request returns 413 and writes no funds/proposals', async t => {
  const { app, call } = await fixture(t);
  const response = await app.inject({ method: 'POST', url: '/assistant/A/extract-image', payload: { filename: 'large.png', dataUrl: 'data:image/png;base64,' + 'A'.repeat(12 * 1024 * 1024) } });
  assert.equal(response.statusCode, 413); assert.equal(response.json().code, 'PAYLOAD_TOO_LARGE');
  const state = await call('GET', ''); assert.equal(state.balance, 1000000); assert.equal(state.proposals.length, 0);
});
