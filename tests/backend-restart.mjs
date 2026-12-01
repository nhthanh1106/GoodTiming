import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const directory = mkdtempSync(join(tmpdir(), 'mam-wallet-restart-'));
const database = join(directory, 'wallet.sqlite');
let child;

async function start() {
  child = spawn(process.execPath, ['apps/backend/dist/index.js'], {
    env: { ...process.env, WALLET_HOST: '127.0.0.1', WALLET_PORT: '0', WALLET_DB_PATH: database },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const lines = createInterface({ input: child.stdout });
  try {
    for await (const line of lines) {
      const url = line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (url) return url;
    }
    throw new Error('Backend did not start');
  } finally { lines.close(); }
}

async function stop() {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exit = once(child, 'exit');
  child.kill();
  await exit;
}

async function read(url, path) {
  const response = await fetch(url + path);
  assert.equal(response.status, 200);
  return response.json();
}

const getAmounts = async url => (await read(url, '/accounts')).map(row => row.balance);
try {
  const before = await start();
  assert.deepEqual(await getAmounts(before), [1_000_000, 200_000]);
  console.log('PASS backend process startup and seed: A=1000000, B=200000');
  const reply = await fetch(before + '/transfers', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'idempotency-key': 'cp06-smoke' },
    body: JSON.stringify({ sender: 'A', recipient: 'B', amount: 100_000, note: 'DEMO smoke test' }),
  });
  assert.equal(reply.status, 201);
  const row = await reply.json();
  assert.deepEqual(await getAmounts(before), [900_000, 300_000]);
  assert.deepEqual(await read(before, '/accounts/A/history'), [row]);
  assert.deepEqual(await read(before, '/accounts/B/history'), [row]);
  console.log('PASS transfer: A=900000, B=300000, total=1200000, one shared history record');
  const originalPid = child.pid;
  await stop();
  const after = await start();
  assert.notEqual(child.pid, originalPid);
  assert.deepEqual(await getAmounts(after), [900_000, 300_000]);
  assert.deepEqual(await read(after, '/accounts/A/history'), [row]);
  assert.deepEqual(await read(after, '/transfers/' + row.id), row);
  console.log('PASS new backend process retained both balances and the exact transfer record');
} finally {
  await stop();
  rmSync(directory, { recursive: true, force: true });
}
