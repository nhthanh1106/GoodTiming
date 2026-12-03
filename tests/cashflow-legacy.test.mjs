import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { buildServer } from '../apps/backend/dist/server.js';

const normal = { source: 'normal', hour: 10, decisionSeconds: 600, recentOrders: 0 };
const high = { source: 'livestream', hour: 1, decisionSeconds: 12, recentOrders: 3 };
function downgrade(state) {
  for (const key of ['availableBalance', 'protectedAmount', 'pocketAllocations', 'salaryCalls', 'learningModel', 'monthPlan', 'merchantIntents', 'scoringMode', 'serverNow']) delete state[key];
  for (const purchase of state.purchases) {
    for (const key of ['holdMinutes', 'holdCycle', 'reviewDue']) delete purchase[key];
    for (const key of ['financialBand', 'impulseBand', 'intervention', 'thinThreshold', 'availableBalance', 'modelVersion', 'impulseFeatures', 'monthPlanRevision', 'monthPlanBefore', 'monthPlanAfter', 'monthPlanDifference']) delete purchase.assessment[key];
    purchase.assessment.policyVersion = 'sample-rules-v1';
  }
}
async function fixture(t) {
  const prefix = resolve(tmpdir(), 'mam-legacy-'), directory = mkdtempSync(prefix), database = join(directory, 'wallet.sqlite');
  const apps = new Set();
  t.after(async () => { for (const app of apps) await app.close(); assert.ok(resolve(directory).startsWith(prefix)); rmSync(directory, { recursive: true, force: true }); });
  async function start() {
    const app = buildServer(database); apps.add(app); await app.ready();
    const call = async (method, path = '', payload, status = 200) => {
      const response = await app.inject({ method, url: '/assistant/A' + path, payload });
      assert.equal(response.statusCode, status, response.body); return response.json();
    };
    return { app, call, stop: async () => { await app.close(); apps.delete(app); } };
  }
  return { database, start };
}

test('LG-01 v1 held/preview migrate once across restart; bought feedback works without changing legacy money', async t => {
  const { database, start } = await fixture(t), first = await start();
  const bought = await first.call('POST', '/purchases/preview', { title: 'Sách đã mua', amount: 100000, context: normal });
  await first.call('POST', '/purchases/' + bought.id + '/decision', { choice: 'buy', assessmentId: bought.assessment.id, key: 'legacy-buy' });
  const held = await first.call('POST', '/purchases/preview', { title: 'Áo đang giữ', amount: 300000, context: high });
  await first.call('POST', '/purchases/' + held.id + '/decision', { choice: 'hold', assessmentId: held.assessment.id, key: 'legacy-hold' });
  const preview = await first.call('POST', '/purchases/preview', { title: 'Đang xem trước', amount: 50000, context: normal });
  await first.stop();
  const db = new DatabaseSync(database), state = JSON.parse(db.prepare('SELECT payload FROM assistant_state WHERE account_id=?').get('A').payload);
  const originalBoughtScore = state.purchases.find(row => row.id === bought.id).assessment.impulseScore;
  const startMs = Date.now() - 15 * 60_000;
  const oldHeld = state.purchases.find(row => row.id === held.id); oldHeld.createdAt = new Date(startMs).toISOString(); oldHeld.holdUntil = new Date(startMs + 48 * 3_600_000).toISOString();
  const oldPreviewId = state.purchases.find(row => row.id === preview.id).assessment.id;
  downgrade(state); db.prepare('UPDATE assistant_state SET payload=? WHERE account_id=?').run(JSON.stringify(state), 'A'); db.close();
  const second = await start(), migrated = await second.call('GET');
  assert.equal(migrated.balance, 900000); assert.equal(migrated.protectedAmount, 0);
  const nextHeld = migrated.purchases.find(row => row.id === held.id);
  assert.equal(nextHeld.status, 'held'); assert.equal(nextHeld.holdMinutes, 10); assert.equal(nextHeld.holdCycle, 1);
  assert.equal(Date.parse(nextHeld.holdUntil), startMs + 600000); assert.equal(nextHeld.reviewDue, true);
  for (const id of [held.id, preview.id]) {
    const p = migrated.purchases.find(row => row.id === id);
    assert.equal(p.assessment.policyVersion, 'matrix-3x3-online-v2');
    assert.equal(p.assessment.modelVersion, 1); assert.ok(p.assessment.impulseFeatures); assert.ok(p.assessment.financialBand);
  }
  assert.notEqual(migrated.purchases.find(row => row.id === preview.id).assessment.id, oldPreviewId);
  const historic = migrated.purchases.find(row => row.id === bought.id);
  assert.equal(historic.status, 'bought'); assert.equal(historic.assessment.impulseScore, originalBoughtScore);
  assert.equal(historic.assessment.policyVersion, 'sample-rules-v1'); assert.equal(historic.assessment.modelVersion, 0);
  const feedback = await second.call('POST', '/purchases/' + bought.id + '/feedback', { kind: 'unused', reason: 'Phản hồi sau nâng cấp' });
  assert.equal(feedback.balance, 900000); assert.equal(feedback.learningModel.updates, 1);
  const storedHeldAssessmentId = feedback.purchases.find(row => row.id === held.id).assessment.id;
  await second.stop();
  const third = await start(), restored = await third.call('GET');
  assert.equal(restored.balance, 900000); assert.equal(restored.purchases.find(row => row.id === held.id).holdUntil, nextHeld.holdUntil);
  assert.equal(restored.purchases.find(row => row.id === held.id).assessment.id, storedHeldAssessmentId);
  assert.equal(restored.learningModel.updates, 1);
});

test('LG-02 old active planned checkout with unavailable event stays visible but cannot debit', async t => {
  const { database, start } = await fixture(t), first = await start();
  const p = await first.call('POST', '/purchases/preview', { title: 'Kế hoạch cũ mất liên kết', amount: 50000, context: normal });
  await first.stop();
  const db = new DatabaseSync(database), state = JSON.parse(db.prepare('SELECT payload FROM assistant_state WHERE account_id=?').get('A').payload);
  state.purchases[0].plannedEventId = 'missing-legacy-event'; downgrade(state);
  db.prepare('UPDATE assistant_state SET payload=? WHERE account_id=?').run(JSON.stringify(state), 'A'); db.close();
  const second = await start(), migrated = await second.call('GET'), active = migrated.purchases.find(row => row.id === p.id);
  assert.equal(active.status, 'preview'); assert.equal(active.assessment.revision, -1); assert.equal(migrated.balance, 1000000);
  const error = await second.call('POST', '/purchases/' + p.id + '/decision', { choice: 'buy', assessmentId: active.assessment.id, key: 'invalid-legacy-plan' }, 409);
  assert.equal(error.code, 'STALE_ASSESSMENT'); assert.equal((await second.call('GET')).balance, 1000000);
});
