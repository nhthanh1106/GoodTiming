import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { buildServer } from '../apps/backend/dist/server.js';
import { openLedger } from '../apps/backend/dist/ledger.js';

const normal = { sender: 'A', recipient: 'B', amount: 100_000, note: 'Kiểm thử ví demo' };
const balances = rows => rows.map(row => row.balance);

async function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'mam-wallet-test-'));
  const database = join(directory, 'wallet.sqlite');
  const instances = new Set();
  t.after(async () => {
    for (const app of instances) await app.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const start = async () => {
    const app = buildServer(database);
    instances.add(app);
    const url = await app.listen({ host: '127.0.0.1', port: 0 });
    return { url, stop: async () => { await app.close(); instances.delete(app); } };
  };
  return { database, start, ...await start() };
}

const get = (url, path) => fetch(url + path).then(response => {
  assert.equal(response.status, 200);
  return response.json();
});
const post = (url, input = normal, key = 'key-1') => fetch(url + '/transfers', {
  method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': key },
  body: JSON.stringify(input),
});
const getBalances = async url => balances(await get(url, '/accounts'));

test('LEDGER-UNIT rejects non-integer amount before changing balances', () => {
  const ledger = openLedger(':memory:');
  try {
    assert.throws(() => ledger.transfer({ ...normal, amount: 1.1 }, 'fraction'), { code: 'INVALID_AMOUNT' });
    assert.deepEqual(balances(ledger.accounts()), [1_000_000, 200_000]);
  } finally { ledger.close(); }
});

test('API-START startup and seed', async t => {
  const { url } = await fixture(t);
  assert.deepEqual(await get(url, '/health'), { status: 'ok', demo: true });
  assert.deepEqual(await getBalances(url), [1_000_000, 200_000]);
});

test('API-VALID valid transfer, conservation, consistent history and detail', async t => {
  const { url } = await fixture(t);
  const response = await post(url);
  assert.equal(response.status, 201);
  const record = await response.json();
  assert.deepEqual({ sender: record.sender, recipient: record.recipient, amount: record.amount, note: record.note }, normal);
  const amounts = await getBalances(url);
  assert.deepEqual(amounts, [900_000, 300_000]);
  assert.equal(amounts.reduce((sum, amount) => sum + amount, 0), 1_200_000);
  assert.deepEqual(await get(url, '/accounts/A/history'), [record]);
  assert.deepEqual(await get(url, '/accounts/B/history'), [record]);
  assert.deepEqual(await get(url, '/transfers/' + record.id), record);
});

for (const [code, description, overrides, status] of [
  ['API-ZERO', 'zero amount', { amount: 0 }, 400],
  ['API-NEG', 'negative amount', { amount: -1 }, 400],
  ['API-TYPE', 'string amount without coercion', { amount: '1000' }, 400],
  ['API-DEST', 'invalid recipient', { recipient: 'Z' }, 400],
  ['API-SELF', 'same sender and recipient', { recipient: 'A' }, 400],
  ['API-FUNDS', 'insufficient balance', { amount: 1_000_001 }, 409],
]) {
  test(code + ' ' + description, async t => {
    const { url } = await fixture(t);
    assert.equal((await post(url, { ...normal, ...overrides })).status, status);
    assert.deepEqual(await getBalances(url), [1_000_000, 200_000]);
    assert.deepEqual(await get(url, '/accounts/A/history'), []);
  });
}

test('API-KEY duplicate request, key conflict and concurrent duplicate across connections', async t => {
  const { url, start } = await fixture(t);
  const peer = await start();
  const replies = await Promise.all([post(url), post(peer.url)]);
  assert.deepEqual(replies.map(reply => reply.status).sort(), [200, 201]);
  const [first, second] = await Promise.all(replies.map(reply => reply.json()));
  assert.deepEqual(first, second);
  assert.equal((await post(url, { ...normal, note: 'Khác' })).status, 409);
  assert.deepEqual(await getBalances(url), [900_000, 300_000]);
  assert.deepEqual(await get(url, '/accounts/A/history'), [first]);
});

test('API-RACE concurrent transfers do not overspend', async t => {
  const { url, start } = await fixture(t);
  const peer = await start();
  const big = { ...normal, amount: 700_000 };
  const replies = await Promise.all([post(url, big, 'race-1'), post(peer.url, big, 'race-2')]);
  assert.deepEqual(replies.map(reply => reply.status).sort(), [201, 409]);
  assert.deepEqual(await getBalances(url), [300_000, 900_000]);
  assert.equal((await get(url, '/accounts/A/history')).length, 1);
});

test('API-ROLLBACK a failed transfer insert reverses both balance writes', async t => {
  const { url, database } = await fixture(t);
  const connection = new DatabaseSync(database);
  try {
    connection.exec("CREATE TRIGGER inject_failure BEFORE INSERT ON transfers BEGIN SELECT RAISE(ABORT, 'test fault'); END;");
    assert.equal((await post(url)).status, 500);
    assert.deepEqual(await getBalances(url), [1_000_000, 200_000]);
    assert.deepEqual(await get(url, '/accounts/A/history'), []);
    connection.exec('DROP TRIGGER inject_failure');
    assert.equal((await post(url)).status, 201);
  } finally { connection.close(); }
});

test('API-RESTART persistence across restart followed by reset', async t => {
  const { url, start, stop } = await fixture(t);
  const response = await post(url);
  const transfer = await response.json();
  assert.equal(response.status, 201);
  await stop();
  const restarted = await start();
  assert.deepEqual(await getBalances(restarted.url), [900_000, 300_000]);
  assert.deepEqual(await get(restarted.url, '/accounts/A/history'), [transfer]);
  assert.equal((await post(restarted.url)).status, 200);
  assert.equal((await fetch(restarted.url + '/reset', { method: 'POST' })).status, 200);
  assert.deepEqual(await getBalances(restarted.url), [1_000_000, 200_000]);
  assert.deepEqual(await get(restarted.url, '/accounts/A/history'), []);
});
