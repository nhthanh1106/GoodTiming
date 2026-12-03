import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { buildServer } from '../apps/backend/dist/server.js';

const persistentDatabase = process.env.WALLET_PREVIEW_DB ? resolve(process.env.WALLET_PREVIEW_DB) : undefined;
if (persistentDatabase) await mkdir(dirname(persistentDatabase), { recursive: true });
const directory = persistentDatabase ? dirname(persistentDatabase) : await mkdtemp(join(tmpdir(), 'mam-wallet-web-'));
const webPort = Number(process.env.WALLET_QA_WEB_PORT ?? '8081');
const apiPort = Number(process.env.WALLET_QA_API_PORT ?? '3781');
const api = buildServer(persistentDatabase ?? join(directory, 'e2e.sqlite'), ['http://127.0.0.1:' + webPort, 'http://localhost:' + webPort]);
// Isolated recording/test server only. Never registered by the application server.
if (process.env.WALLET_RECORDING_CLOCK === '1') {
  const actualNow = Date.now.bind(Date);
  let offset = 0;
  Date.now = () => actualNow() + offset;
  api.post('/__recording/clock', async request => {
    const seconds = Number(request.body?.advanceSeconds);
    if (!Number.isInteger(seconds) || seconds < 0 || seconds > 3600) throw new Error('Invalid recording clock advance');
    offset += seconds * 1000;
    return { serverNow: new Date(Date.now()).toISOString(), advancedSeconds: seconds };
  });
}
await api.listen({ host: '127.0.0.1', port: apiPort });
const root = resolve('apps/mobile/dist');
const gallery = resolve('screenshots/ui-v3');
const comparison = resolve('screenshots/ui-strict');
const userKit = resolve('screenshots/ui-user-kit');
const visualReview = resolve('screenshots/ui-overhaul');
const cashflowReview = resolve('screenshots/cashflow');
const cashflowV2Review = resolve('screenshots/cashflow-v2');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png' };
const web = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (url.pathname === '/wallet-config.json') {
      response.setHeader('content-type', 'application/json');
      response.setHeader('cache-control', 'no-store');
      response.end(JSON.stringify({ apiBaseUrl: 'http://127.0.0.1:' + apiPort }));
      return;
    }
    const galleryIndex = url.pathname === '/gallery/' || url.pathname === '/gallery';
    const galleryImage = /^\/gallery\/(?:360|390|412)\/\d\d-[a-z-]+\.png$/.test(url.pathname);
    const comparisonIndex = url.pathname === '/comparison/' || url.pathname === '/comparison';
    const comparisonImage = /^\/comparison\/(?:reference|360|390|412)\/\d\d-[a-z-]+\.png$/.test(url.pathname);
    const userKitIndex = url.pathname === '/user-kit/' || url.pathname === '/user-kit';
    const userKitImage = /^\/user-kit\/(?:reference|360|390|412)\/\d\d-[a-z-]+\.png$/.test(url.pathname);
    const visualReviewIndex = url.pathname === '/visual-review/' || url.pathname === '/visual-review';
    const visualReviewImage = /^\/visual-review\/(?:before|after)\/(?:360|390|412)\/\d\d-[a-z-]+\.png$/.test(url.pathname);
    const cashflowIndex = url.pathname === '/cashflow-review/' || url.pathname === '/cashflow-review';
    const cashflowImage = /^\/cashflow-review\/(?:360|390|412)\/[a-z0-9-]+\.png$/.test(url.pathname);
    const cashflowV2Index = ['/cashflow-v2-review', '/cashflow-v2-review/'].includes(url.pathname);
    const cashflowV2Image = /^\/cashflow-v2-review\/(?:360|390|412)\/[a-z0-9-]+\.png$/.test(url.pathname);
    const base = cashflowV2Index || cashflowV2Image ? cashflowV2Review : cashflowIndex || cashflowImage ? cashflowReview : visualReviewIndex || visualReviewImage ? visualReview : userKitIndex || userKitImage ? userKit : comparisonIndex || comparisonImage ? comparison : galleryIndex || galleryImage ? gallery : root;
    const filename = cashflowV2Index || cashflowIndex || visualReviewIndex || userKitIndex || comparisonIndex || galleryIndex ? 'index.html'
      : cashflowV2Image ? url.pathname.slice('/cashflow-v2-review/'.length)
      : cashflowImage ? url.pathname.slice('/cashflow-review/'.length)
      : visualReviewImage ? url.pathname.slice('/visual-review/'.length)
      : userKitImage ? url.pathname.slice('/user-kit/'.length)
      : comparisonImage ? url.pathname.slice('/comparison/'.length) : galleryImage ? url.pathname.slice('/gallery/'.length)
      : ['/merchant-demo', '/merchant-demo/'].includes(url.pathname) ? 'merchant-demo/index.html'
      : ['/', '/showcase'].includes(url.pathname) ? 'index.html' : '.' + decodeURIComponent(url.pathname);
    const path = resolve(base, filename);
    if (!path.startsWith(base + sep) || !(await stat(path)).isFile()) throw new Error('Missing file');
    response.setHeader('content-type', mime[extname(path)] ?? 'application/octet-stream');
    createReadStream(path).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
});
web.listen(webPort, '127.0.0.1', () => console.log('Ví Mầm web: http://127.0.0.1:' + webPort + '/#cashflow'));
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, async () => {
    web.close();
    await api.close();
    if (!persistentDatabase) await rm(directory, { recursive: true, force: true });
  });
}
