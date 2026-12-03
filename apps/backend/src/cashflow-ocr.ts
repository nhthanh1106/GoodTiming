import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import sharp from 'sharp';
import { createWorker, OEM, PSM, type Worker } from 'tesseract.js';
import { AssistantError } from './cashflow-errors.js';

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 12_000_000;
const MAX_QUEUE = 4;
const OCR_TIMEOUT_MS = 30_000;
const ENGINE = 'Tesseract.js 7.0.0 · vie+eng · local';
// Both source and compiled dist sit one level below apps/backend.
const cacheDirectory = fileURLToPath(new URL('../../../.data/ocr/', import.meta.url));
const modelSources = {
  vie: {
    url: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/vie@1.0.0/4.0.0_best_int/vie.traineddata.gz',
    sha256: '112f6fd1d04ab4cb0208cad9cada8de214ae33a1e4db3750ffcda69262aef0a8',
  },
  eng: {
    url: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz',
    sha256: '5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747',
  },
};
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

export interface ScreenshotOcrInput {
  fileName: string;
  mimeType: string;
  dataBase64: string;
  selfName?: string;
}

export interface ScreenshotOcrResult {
  text: string;
  confidence: number;
  engine: string;
  imageHash: string;
  warnings: string[];
}

let worker: Worker | undefined;
let workerPromise: Promise<Worker> | undefined;
let queue: Promise<void> = Promise.resolve();
let pending = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
let modelsPromise: Promise<void> | undefined;

interface ModelRecord { url: string; sha256: string; bytes: number }

async function ensureModels(): Promise<void> {
  await mkdir(cacheDirectory, { recursive: true });
  const manifest: Record<string, ModelRecord> = {};
  for (const [language, { url, sha256 }] of Object.entries(modelSources)) {
    const destination = `${cacheDirectory}/${language}.traineddata`;
    try {
      const existing = await readFile(destination);
      if (digest(existing) === sha256) {
        manifest[language] = { url, sha256, bytes: existing.length };
        continue;
      }
    } catch { /* Missing or incomplete cache: fetch this language only. */ }
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: 'error' });
    if (!response.ok || !response.body) throw new Error(`Cannot load ${language} OCR model (${response.status}).`);
    const chunks: Uint8Array[] = [];
    let length = 0;
    for await (const chunk of response.body) {
      length += chunk.length;
      if (length > 16 * 1024 * 1024) throw new Error('OCR model download exceeds the supported size.');
      chunks.push(chunk);
    }
    const bytes = gunzipSync(Buffer.concat(chunks), { maxOutputLength: 32 * 1024 * 1024 });
    if (digest(bytes) !== sha256) throw new Error('OCR model checksum does not match the pinned release.');
    await writeFile(`${destination}.part`, bytes);
    await rename(`${destination}.part`, destination);
    manifest[language] = { url, sha256, bytes: bytes.length };
  }
  await writeFile(`${cacheDirectory}/models-manifest.json`, JSON.stringify(manifest, null, 2));
}

async function getWorker(): Promise<Worker> {
  if (worker) return worker;
  if (!workerPromise) {
    workerPromise = (async () => {
      modelsPromise ??= ensureModels().catch((error) => { modelsPromise = undefined; throw error; });
      await modelsPromise;
      // No uploaded image or recognized text is sent to the model distribution host.
      const created = await createWorker(['vie', 'eng'], OEM.LSTM_ONLY, {
        langPath: cacheDirectory,
        cachePath: cacheDirectory,
        cacheMethod: 'readOnly',
        gzip: false,
        logger: () => {},
        errorHandler: () => {},
      });
      try {
        await created.setParameters({
          tessedit_pageseg_mode: PSM.SPARSE_TEXT,
          preserve_interword_spaces: '1',
          user_defined_dpi: '150',
        });
      } catch (error) { await created.terminate(); throw error; }
      worker = created;
      return created;
    })().catch((error) => { workerPromise = undefined; throw error; });
  }
  return workerPromise;
}

async function terminateWorker(): Promise<void> {
  const current = worker;
  worker = undefined;
  workerPromise = undefined;
  if (current) await current.terminate();
}

function scheduleIdleClose(): void {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (pending === 0) void terminateWorker();
  }, 30_000);
  idleTimer.unref();
}

async function recognize(bytes: Buffer): Promise<{ text: string; confidence: number }> {
  let current: Worker;
  try { current = await getWorker(); }
  catch { throw new AssistantError(503, 'OCR_UNAVAILABLE', 'Không thể khởi động OCR local. Kiểm tra bộ model đã lưu hoặc kết nối tải model lần đầu.'); }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const recognized = await Promise.race([
      current.recognize(bytes),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new AssistantError(504, 'OCR_TIMEOUT', 'Ảnh mất quá lâu để đọc. Hãy cắt vùng tin nhắn rõ hơn rồi thử lại.')), OCR_TIMEOUT_MS);
      }),
    ]);
    return { text: recognized.data.text, confidence: recognized.data.confidence };
  } catch (error) {
    await terminateWorker(); // A timeout also stops the OCR worker, rather than leaving CPU work behind.
    if (error instanceof AssistantError) throw error;
    throw new AssistantError(422, 'OCR_FAILED', 'Không đọc được ảnh này. Hãy chọn ảnh chụp rõ, không bị cắt mất nội dung.');
  } finally { if (timer) clearTimeout(timer); }
}

async function decodeScreenshot(input: ScreenshotOcrInput): Promise<{ bytes: Buffer; imageHash: string }> {
  if (!input || typeof input !== 'object' || typeof input.fileName !== 'string' || input.fileName.length > 180
    || typeof input.dataBase64 !== 'string' || !['image/png', 'image/jpeg'].includes(input.mimeType)) {
    throw new AssistantError(400, 'INVALID_SCREENSHOT', 'Chỉ hỗ trợ ảnh PNG hoặc JPEG.');
  }
  if (input.selfName !== undefined && (typeof input.selfName !== 'string' || input.selfName.length > 80)) {
    throw new AssistantError(400, 'INVALID_SELF_NAME', 'Tên của bạn không hợp lệ.');
  }
  const encoded = input.dataBase64;
  if (encoded.length > 4 * Math.ceil(MAX_BYTES / 3)) throw new AssistantError(413, 'SCREENSHOT_TOO_LARGE', 'Ảnh tối đa 8 MB.');
  const padding = encoded.indexOf('=');
  // A repeated capture-group regex can exhaust the JS regexp stack on an 8 MB upload.
  const validPadding = padding < 0 || (padding === encoded.length - 1) || (padding === encoded.length - 2 && encoded.endsWith('=='));
  if (!encoded.length || encoded.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(encoded) || !validPadding) {
    throw new AssistantError(400, 'INVALID_SCREENSHOT', 'Dữ liệu ảnh không hợp lệ.');
  }
  const original = Buffer.from(encoded, 'base64');
  if (original.length > MAX_BYTES) throw new AssistantError(413, 'SCREENSHOT_TOO_LARGE', 'Ảnh tối đa 8 MB.');
  const png = original.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = original[0] === 0xff && original[1] === 0xd8 && original[2] === 0xff;
  if ((input.mimeType === 'image/png' && !png) || (input.mimeType === 'image/jpeg' && !jpeg)) {
    throw new AssistantError(400, 'SCREENSHOT_MIME_MISMATCH', 'Định dạng ảnh thực tế khác loại tệp đã khai báo.');
  }
  try {
    const image = sharp(original, { limitInputPixels: MAX_PIXELS, failOn: 'error', animated: false });
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height || metadata.width < 40 || metadata.height < 40
      || metadata.width > 10_000 || metadata.height > 10_000 || metadata.width * metadata.height > MAX_PIXELS
      || (metadata.pages ?? 1) !== 1 || !['png', 'jpeg'].includes(metadata.format ?? '')) {
      throw new AssistantError(400, 'INVALID_SCREENSHOT_DIMENSIONS', 'Ảnh cần rõ nội dung, tối đa 12 triệu pixel và một khung hình.');
    }
    // Normalize orientation, transparent backgrounds and very wide screenshots before OCR.
    const scale = Math.min(1800 / metadata.width, 2600 / metadata.height, metadata.width < 1000 ? 1000 / metadata.width : 1);
    const bytes = await image.rotate().flatten({ background: '#ffffff' })
      .resize({ width: Math.max(1, Math.round(metadata.width * scale)), height: Math.max(1, Math.round(metadata.height * scale)), fit: 'inside' })
      .png().toBuffer();
    return { bytes, imageHash: digest(original) };
  } catch (error) {
    if (error instanceof AssistantError) throw error;
    throw new AssistantError(400, 'INVALID_SCREENSHOT', 'Ảnh bị hỏng hoặc vượt giới hạn 12 triệu pixel.');
  }
}

/** Validate and normalize before an explicitly consented vision request; no OCR/network. */
export async function prepareVisionScreenshot(input: ScreenshotOcrInput) {
  const result = await decodeScreenshot(input);
  if (result.bytes.length > 5 * 1024 * 1024) throw new AssistantError(413, 'VISION_IMAGE_TOO_LARGE', 'Ảnh sau chuẩn hóa vượt 5 MB. Hãy cắt vùng tin nhắn rồi thử lại.');
  return { image: result.bytes.toString('base64'), imageHash: result.imageHash };
}

/** OCR only. The caller must create review proposals; never write ledger entries from this result. */
export async function extractScreenshot(input: ScreenshotOcrInput): Promise<ScreenshotOcrResult> {
  if (pending >= MAX_QUEUE) throw new AssistantError(503, 'OCR_BUSY', 'OCR đang xử lý ảnh khác. Vui lòng thử lại sau.');
  pending += 1;
  if (idleTimer) clearTimeout(idleTimer);
  const result = queue.then(async () => {
    const { bytes, imageHash } = await decodeScreenshot(input);
    const recognized = await recognize(bytes);
    const text = recognized.text.normalize('NFC').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, 8000);
    const confidence = Math.round(Math.min(100, Math.max(0, Number.isFinite(recognized.confidence) ? recognized.confidence : 0)));
    const warnings = [
      'OCR chỉ đọc chữ; chưa xác minh người gửi từng tin nhắn. Hãy kiểm tra người nợ, người nhận, số tiền và chiều dòng tiền.',
    ];
    if (!text) warnings.push('UNKNOWN: Không tìm thấy chữ rõ trong ảnh. Không tạo khoản thu hoặc khoản chi tự động.');
    else if (confidence < 70) warnings.push('Một số chữ chưa rõ; cần đối chiếu lại ảnh gốc.');
    if (!input.selfName?.trim()) warnings.push('Chưa biết tên của bạn trong đoạn chat; cần xác nhận chiều dòng tiền.');
    return { text, confidence, engine: ENGINE, imageHash, warnings };
  });
  queue = result.then(() => {}, () => {});
  try { return await result; }
  finally { pending -= 1; if (!pending) scheduleIdleClose(); }
}

/** Release the reused local worker when the HTTP application closes or tests finish. */
export async function closeScreenshotOcr(): Promise<void> {
  if (idleTimer) clearTimeout(idleTimer);
  await queue;
  await terminateWorker();
}
