import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { extractScreenshot, closeScreenshotOcr } from '../apps/backend/dist/cashflow-ocr.js';
import { makeDebtChat } from './fixtures/debt-chat-image.mjs';

after(async () => { await closeScreenshotOcr(); });

const upload = (image, mimeType = 'image/png', extra = {}) => ({
  fileName: 'arbitrary-upload.png', mimeType, dataBase64: image.toString('base64'), selfName: 'An', ...extra,
});

test('OCR reads Vietnamese names, debts and dates from actual screenshot pixels', { timeout: 120_000 }, async () => {
  const image = await readFile(new URL('./fixtures/debt-chat.png', import.meta.url));
  const result = await extractScreenshot(upload(image));
  assert.match(result.text, /Minh\s+nợ\s+An\s+200[.,]?000/i);
  assert.match(result.text, /An\s+nợ\s+Lan\s+150[.,]?000/i);
  assert.match(result.text, /05\/12\/2026/);
  assert.match(result.text, /07\/12\/2026/);
  assert.match(result.engine, /Tesseract.*vie\+eng.*local/);
  assert.ok(result.confidence > 0 && result.confidence <= 100);
  assert.equal(result.imageHash, createHash('sha256').update(image).digest('hex'));
  assert.ok(result.warnings.some((warning) => /chưa xác minh người gửi/.test(warning)));
  console.info(JSON.stringify({ case: 'actual-vietnamese-screenshot', engine: result.engine, confidence: result.confidence, imageHash: result.imageHash }));
});

test('Different pixels with identical filename produce different OCR debt amounts', { timeout: 60_000 }, async () => {
  const image = await makeDebtChat({ incomingName: 'Bình', incomingAmount: '375.000', outgoingName: 'Mai', outgoingAmount: '95.000' });
  const result = await extractScreenshot(upload(image));
  assert.match(result.text, /Bình\s+nợ\s+An\s+375[.,]?000/i);
  assert.match(result.text, /An\s+nợ\s+Mai\s+95[.,]?000/i);
  assert.doesNotMatch(result.text, /200[.,]?000/);
});

test('JPEG screenshots are decoded and read, without requiring filename extension', { timeout: 60_000 }, async () => {
  const image = await makeDebtChat({ incomingAmount: '480.000', format: 'jpeg' });
  const result = await extractScreenshot(upload(image, 'image/jpeg', { fileName: 'no-extension', selfName: undefined }));
  assert.match(result.text, /480[.,]?000/);
  assert.ok(result.warnings.some((warning) => /Chưa biết tên của bạn/.test(warning)));
});

test('Blank screenshot returns UNKNOWN and no invented debt', { timeout: 60_000 }, async () => {
  const image = await sharp({ create: { width: 800, height: 700, channels: 3, background: '#ffffff' } }).png().toBuffer();
  const result = await extractScreenshot(upload(image));
  assert.equal(result.text, '');
  assert.ok(result.warnings.some((warning) => /UNKNOWN/.test(warning)));
});

test('Malformed input, forged MIME, corrupted image and excessive dimensions are rejected', async () => {
  await assert.rejects(extractScreenshot({ fileName: 'x.png', mimeType: 'image/png', dataBase64: '!!!=' }), { code: 'INVALID_SCREENSHOT' });
  await assert.rejects(extractScreenshot(upload(Buffer.from('not an image'))), { code: 'SCREENSHOT_MIME_MISMATCH' });
  const png = await makeDebtChat();
  await assert.rejects(extractScreenshot(upload(png, 'image/jpeg')), { code: 'SCREENSHOT_MIME_MISMATCH' });
  await assert.rejects(extractScreenshot(upload(png.subarray(0, 35))), { code: 'INVALID_SCREENSHOT' });
  await assert.rejects(extractScreenshot({ fileName: 'large.png', mimeType: 'image/png', dataBase64: 'A'.repeat(4 * Math.ceil(8 * 1024 * 1024 / 3) + 4) }), { code: 'SCREENSHOT_TOO_LARGE' });
  const oversized = await sharp({ create: { width: 4000, height: 4000, channels: 3, background: '#ffffff' } }).png().toBuffer();
  await assert.rejects(extractScreenshot(upload(oversized)), { code: 'INVALID_SCREENSHOT' });
});

test('Queued arbitrary uploads retain their own results and image provenance', { timeout: 60_000 }, async () => {
  const [first, second] = await Promise.all([
    makeDebtChat({ incomingAmount: '610.000' }),
    makeDebtChat({ incomingAmount: '720.000' }),
  ]);
  const [left, right] = await Promise.all([extractScreenshot(upload(first)), extractScreenshot(upload(second))]);
  assert.match(left.text, /610[.,]?000/);
  assert.match(right.text, /720[.,]?000/);
  assert.notEqual(left.imageHash, right.imageHash);
});
