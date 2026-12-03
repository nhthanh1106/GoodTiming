import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { buildServer } from './server.js';

const database = resolve(process.env.WALLET_DB_PATH ?? '.data/wallet.sqlite');
mkdirSync(dirname(database), { recursive: true });
const origins = (process.env.WALLET_WEB_ORIGINS ?? 'http://localhost:8081,http://127.0.0.1:8081')
  .split(',').map(origin => origin.trim()).filter(Boolean);
const app = buildServer(database, origins);
const address = await app.listen({
  host: process.env.WALLET_HOST ?? '127.0.0.1',
  port: Number(process.env.WALLET_PORT ?? 3781),
});
console.log('Ví MoMo DEMO API listening on ' + address);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => { await app.close(); });
}
