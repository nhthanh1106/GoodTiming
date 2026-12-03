import type { FastifyInstance } from 'fastify';
import { AssistantError } from './cashflow-errors.js';
import { extractScreenshot, closeScreenshotOcr } from './cashflow-ocr.js';
import type { CashflowStore } from './cashflow-store.js';

type AccountParams = { account: string; id: string };
export function registerCashflowRoutes(app: FastifyInstance, store: CashflowStore, accounts: () => { id: string }[]) {
  const route = (method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string,
    run: (account: string, id: string, body: unknown) => unknown) => {
    app.route<{ Params: AccountParams; Body: unknown }>({ method, url: '/assistant/:account' + path,
      handler: req => run(req.params.account, req.params.id, req.body) });
  };
  route('GET', '', account => store.state(account));
  route('PUT', '/plan', (account, _, body) => store.plan(account, body));
  route('POST', '/events', (account, _, body) => store.addEvent(account, body));
  route('POST', '/events/batch', (account, _, body) => store.batch(account, body));
  route('PATCH', '/events/:id', (account, id, body) => store.editEvent(account, id, body));
  route('DELETE', '/events/:id', (account, id) => store.removeEvent(account, id));
  route('POST', '/events/:id/settle', (account, id, body) => store.settle(account, id, body));
  route('POST', '/extract-image', async (account, _, body) => {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AssistantError(400, 'INVALID_IMAGE', 'Dữ liệu ảnh không hợp lệ.');
    const row = body as Record<string, unknown>;
    if (Object.keys(row).some(key => !['dataUrl', 'filename', 'selfName'].includes(key)) || typeof row.dataUrl !== 'string'
      || typeof row.filename !== 'string' || row.filename.length > 200 || row.selfName !== undefined && (typeof row.selfName !== 'string' || row.selfName.length > 80))
      throw new AssistantError(400, 'INVALID_IMAGE', 'Ảnh hoặc tên người sở hữu không hợp lệ.');
    const match = row.dataUrl.match(/^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=\r\n]+)$/);
    if (!match) throw new AssistantError(400, 'INVALID_IMAGE', 'Chỉ hỗ trợ ảnh PNG/JPEG dạng base64.');
    store.state(account);
    const result = await extractScreenshot({ fileName: row.filename, mimeType: match[1], dataBase64: match[2], selfName: row.selfName as string | undefined });
    return store.extractImage(account, result, row.selfName as string | undefined);
  });
  route('POST', '/salary/receive', (account, _, body) => store.salaryReceive(account, body));
  route('POST', '/salary/calls/:id/action', (account, id, body) => store.salaryCallAction(account, id, body));
  route('POST', '/pockets/lock', (account, _, body) => store.lockPocket(account, body));
  route('POST', '/pockets/release', (account, _, body) => store.releasePocket(account, body));
  route('POST', '/learning/reset', account => store.resetLearning(account));
  route('POST', '/purchases/:id/refund', (account, id, body) => store.refund(account, id, body));
  route('POST', '/merchant/intents', (account, _, body) => store.createMerchantIntent(account, body));
  route('GET', '/merchant/intents/:id', (account, id) => store.merchantIntent(account, id));
  route('POST', '/merchant/intents/:id/open', (account, id) => store.openMerchantIntent(account, id));
  route('POST', '/extract', (account, _, body) => store.extract(account, body));
  route('POST', '/proposals/:id/confirm', (account, id, body) => store.confirm(account, id, body));
  route('POST', '/proposals/:id/dismiss', (account, id) => store.dismiss(account, id));
  route('POST', '/recurring', account => store.recurring(account));
  route('POST', '/purchases/preview', (account, _, body) => store.preview(account, body));
  route('POST', '/purchases/:id/decision', (account, id, body) => store.decision(account, id, body));
  route('POST', '/purchases/:id/feedback', (account, id, body) => store.feedback(account, id, body));
  route('POST', '/reminders/run', account => store.reminders(account));
  route('POST', '/scenario', (account, _, body) => store.scenario(account, body));
  const timer = setInterval(() => {
    for (const account of accounts()) {
      try { store.reminders(account.id, true); }
      catch (error) { app.log.error(error, 'Local assistant reminder tick failed'); }
    }
  }, 30_000);
  timer.unref();
  app.addHook('onClose', async () => { clearInterval(timer); await closeScreenshotOcr(); });
}
