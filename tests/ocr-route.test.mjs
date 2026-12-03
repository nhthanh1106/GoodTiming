import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { buildServer } from '../apps/backend/dist/server.js';
import { makeDebtChat } from './fixtures/debt-chat-image.mjs';

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'mam-ocr-route-'));
  const app = buildServer(join(directory, 'wallet.sqlite'));
  t.after(async () => {
    await app.close();
    assert.equal(dirname(resolve(directory)), resolve(tmpdir()));
    assert.ok(basename(directory).startsWith('mam-ocr-route-'));
    await rm(directory, { recursive: true, force: true });
  });
  const request = async (url, payload, expected = 200) => {
    const response = await app.inject({ method: payload === undefined ? 'GET' : 'POST', url, payload });
    const body = response.json();
    assert.equal(response.statusCode, expected, JSON.stringify(body));
    return body;
  };
  return { request };
}

const body = (image, selfName) => ({ dataUrl: 'data:image/png;base64,' + image.toString('base64'), filename: 'any-chat.png', ...(selfName ? { selfName } : {}) });

test('OCR route creates named incoming/outgoing review proposals with provenance, no money or event writes', { timeout: 120_000 }, async (t) => {
  const { request } = await fixture(t);
  const image = await readFile(new URL('./fixtures/debt-chat.png', import.meta.url));
  const before = await request('/assistant/A');
  const beforeAccounts = await request('/accounts');
  const beforeHistory = await request('/accounts/A/history');
  const beforeOther = await request('/assistant/B');
  const result = await request('/assistant/A/extract-image', body(image, 'An'));
  const proposals = result.proposals.filter((proposal) => proposal.source === 'screenshot');
  assert.equal(proposals.length, 2);
  const incoming = proposals.find((proposal) => proposal.direction === 'in');
  const outgoing = proposals.find((proposal) => proposal.direction === 'out');
  assert.ok(incoming);
  assert.ok(outgoing);
  assert.deepEqual([incoming.debtor, incoming.creditor, incoming.party, incoming.amount, incoming.date], ['Minh', 'An', 'Minh', 200_000, '2026-12-05']);
  assert.deepEqual([outgoing.debtor, outgoing.creditor, outgoing.party, outgoing.amount, outgoing.date], ['An', 'Lan', 'Lan', 150_000, '2026-12-07']);
  const imageHash = createHash('sha256').update(image).digest('hex');
  for (const proposal of proposals) {
    assert.equal(proposal.imageHash, imageHash);
    assert.ok(proposal.ocrConfidence > 0 && proposal.ocrConfidence <= 100);
    assert.match(proposal.ocrEngine, /Tesseract.*vie\+eng.*local/);
    assert.match(proposal.sourceSpan, /nợ.*ngày/);
    assert.equal(proposal.status, 'pending');
    assert.deepEqual(proposal.missingFields, []);
    assert.ok(proposal.ocrWarnings.some((warning) => /chưa xác minh/.test(warning)));
  }
  assert.deepEqual(result.events, before.events);
  assert.equal(result.balance, before.balance);
  assert.equal(result.availableBalance, before.availableBalance);
  assert.deepEqual(await request('/accounts'), beforeAccounts);
  assert.deepEqual(await request('/accounts/A/history'), beforeHistory);
  const { serverNow: beforeNow, ...otherBefore } = beforeOther;
  const { serverNow: afterNow, ...otherAfter } = await request('/assistant/B');
  assert.ok(Date.parse(afterNow) >= Date.parse(beforeNow));
  assert.deepEqual(otherAfter, otherBefore);
  const duplicate = await request('/assistant/A/extract-image', body(image, 'An'));
  assert.equal(duplicate.proposals.filter((proposal) => proposal.imageHash === imageHash).length, 2);
});

test('Screenshot without selfName leaves named debts UNKNOWN instead of guessing the owner', { timeout: 60_000 }, async (t) => {
  const { request } = await fixture(t);
  const image = await readFile(new URL('./fixtures/debt-chat.png', import.meta.url));
  const result = await request('/assistant/A/extract-image', body(image));
  const proposals = result.proposals.filter((proposal) => proposal.source === 'screenshot');
  assert.equal(proposals.length, 2);
  for (const proposal of proposals) {
    assert.equal(proposal.direction, null);
    assert.equal(proposal.party, '');
    assert.ok(proposal.missingFields.includes('direction'));
    assert.ok(proposal.missingFields.includes('party'));
    assert.equal(proposal.status, 'pending');
  }
  const unresolved = await request('/assistant/A/proposals/' + proposals[0].id + '/confirm', {}, 400);
  assert.ok(unresolved.code);
});

test('First-person screenshot wording remains UNKNOWN even when uploader supplies their name', { timeout: 60_000 }, async (t) => {
  const { request } = await fixture(t);
  const image = await makeDebtChat({ incomingText: 'Minh nợ tôi 200.000đ, ngày 05/12/2026.', outgoingText: 'Tôi nợ Lan 150.000đ, ngày 07/12/2026.' });
  const before = await request('/assistant/A');
  const result = await request('/assistant/A/extract-image', body(image, 'An'));
  const proposals = result.proposals.filter((proposal) => proposal.source === 'screenshot');
  assert.equal(proposals.length, 2);
  for (const proposal of proposals) {
    assert.equal(proposal.direction, null);
    assert.equal(proposal.party, '');
    assert.ok(proposal.missingFields.includes('direction'));
    assert.equal(proposal.status, 'pending');
  }
  assert.deepEqual(result.events, before.events);
  assert.equal(result.balance, before.balance);
});

test('Negated and already-paid screenshot statements cannot become confident debt directions', { timeout: 60_000 }, async (t) => {
  const { request } = await fixture(t);
  const image = await makeDebtChat({ incomingText: 'Minh không nợ An 200.000đ, ngày 05/12/2026.', outgoingText: 'An đã trả nợ Lan 150.000đ, ngày 07/12/2026.' });
  const before = await request('/assistant/A');
  const result = await request('/assistant/A/extract-image', body(image, 'An'));
  const proposals = result.proposals.filter((proposal) => proposal.source === 'screenshot');
  assert.equal(proposals.length, 2);
  for (const proposal of proposals) {
    assert.equal(proposal.direction, null);
    assert.equal(proposal.party, '');
    assert.ok(proposal.missingFields.includes('direction'));
    assert.ok(proposal.ocrWarnings.length > 1);
    assert.equal(proposal.status, 'pending');
  }
  assert.deepEqual(result.events, before.events);
  assert.equal(result.balance, before.balance);
});

test('OCR route rejects malformed image and unknown account without creating proposals', async (t) => {
  const { request } = await fixture(t);
  const before = await request('/assistant/A');
  await request('/assistant/A/extract-image', { dataUrl: 'data:image/png;base64,bm90LWFuLWltYWdl', filename: 'x.png' }, 400);
  const image = await readFile(new URL('./fixtures/debt-chat.png', import.meta.url));
  await request('/assistant/not-a-real-account/extract-image', body(image, 'An'), 404);
  const after = await request('/assistant/A');
  assert.deepEqual(after.proposals, before.proposals);
  assert.deepEqual(after.events, before.events);
  assert.equal(after.balance, before.balance);
});
