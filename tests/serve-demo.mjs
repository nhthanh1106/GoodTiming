import { createReadStream } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { buildServer } from '../apps/backend/dist/server.js';

const directory = await mkdtemp(join(tmpdir(), 'mam-wallet-web-'));
const webPort = Number(process.env.WALLET_QA_WEB_PORT ?? '8081');
const apiPort = Number(process.env.WALLET_QA_API_PORT ?? '3781');
const api = buildServer(join(directory, 'e2e.sqlite'), ['http://127.0.0.1:' + webPort]);
await api.listen({ host: '127.0.0.1', port: apiPort });
const root = resolve('apps/mobile/dist');
const gallery = resolve('screenshots/ui-v3');
const comparison = resolve('screenshots/ui-strict');
const userKit = resolve('screenshots/ui-user-kit');
const visualReview = resolve('screenshots/ui-overhaul');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png' };
const web = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    const galleryIndex = url.pathname === '/gallery/' || url.pathname === '/gallery';
    const galleryImage = /^\/gallery\/(?:360|390|412)\/\d\d-[a-z-]+\.png$/.test(url.pathname);
    const comparisonIndex = url.pathname === '/comparison/' || url.pathname === '/comparison';
    const comparisonImage = /^\/comparison\/(?:reference|360|390|412)\/\d\d-[a-z-]+\.png$/.test(url.pathname);
    const userKitIndex = url.pathname === '/user-kit/' || url.pathname === '/user-kit';
    const userKitImage = /^\/user-kit\/(?:reference|360|390|412)\/\d\d-[a-z-]+\.png$/.test(url.pathname);
    const visualReviewIndex = url.pathname === '/visual-review/' || url.pathname === '/visual-review';
    const visualReviewImage = /^\/visual-review\/(?:before|after)\/(?:360|390|412)\/\d\d-[a-z-]+\.png$/.test(url.pathname);
    const base = visualReviewIndex || visualReviewImage ? visualReview : userKitIndex || userKitImage ? userKit : comparisonIndex || comparisonImage ? comparison : galleryIndex || galleryImage ? gallery : root;
    const filename = visualReviewIndex || userKitIndex || comparisonIndex || galleryIndex ? 'index.html'
      : visualReviewImage ? url.pathname.slice('/visual-review/'.length)
      : userKitImage ? url.pathname.slice('/user-kit/'.length)
      : comparisonImage ? url.pathname.slice('/comparison/'.length) : galleryImage ? url.pathname.slice('/gallery/'.length)
      : ['/', '/showcase'].includes(url.pathname) ? 'index.html' : '.' + decodeURIComponent(url.pathname);
    const path = resolve(base, filename);
    if (!path.startsWith(base + sep) || !(await stat(path)).isFile()) throw new Error('Missing file');
    response.setHeader('content-type', mime[extname(path)] ?? 'application/octet-stream');
    createReadStream(path).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
});
web.listen(webPort, '127.0.0.1');
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, async () => {
    web.close();
    await api.close();
    await rm(directory, { recursive: true, force: true });
  });
}
