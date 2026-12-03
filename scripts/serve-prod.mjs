// Single-port production server: Fastify serves the API and the exported web (apps/mobile/dist)
// on one origin, so the frontend's relative fetches ('/accounts', '/assistant/...') hit this same API.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import fastifyStatic from '@fastify/static';
import { buildServer } from '../apps/backend/dist/server.js';

const database = resolve(process.env.WALLET_DB_PATH ?? '.data/wallet.sqlite');
mkdirSync(dirname(database), { recursive: true });

const origins = (process.env.WALLET_WEB_ORIGINS ?? '')
  .split(',').map(o => o.trim()).filter(Boolean);
const app = buildServer(database, origins);

const webRoot = resolve('apps/mobile/dist');
// merchant-demo reads this; '' => same origin, so it calls /assistant/... on this server.
app.get('/wallet-config.json', async (_req, reply) => {
  reply.header('cache-control', 'no-store').send({ apiBaseUrl: '' });
});
await app.register(fastifyStatic, { root: webRoot, index: ['index.html'] });
// SPA navigations (hash router) fall back to index.html; non-HTML misses stay 404.
app.setNotFoundHandler((req, reply) => {
  if (req.method === 'GET' && (req.headers.accept ?? '').includes('text/html')) {
    return reply.sendFile('index.html');
  }
  return reply.code(404).send({ code: 'NOT_FOUND', message: 'Không tìm thấy.' });
});

const address = await app.listen({
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 8080),
});
console.log('Ví MoMo DEMO listening on ' + address);
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => { await app.close(); });
}
