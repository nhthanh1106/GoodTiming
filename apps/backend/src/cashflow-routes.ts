import type { FastifyInstance } from 'fastify';
import { AssistantError } from './cashflow-errors.js';
import { extractScreenshot, closeScreenshotOcr, prepareVisionScreenshot } from './cashflow-ocr.js';
import { createClaudeClient, type ClaudeClient } from './cashflow-claude.js';
import type { CashflowStore } from './cashflow-store.js';

type AccountParams = { account: string; id: string };
export function registerCashflowRoutes(app: FastifyInstance, store: CashflowStore, accounts: () => { id: string }[], claude: ClaudeClient = createClaudeClient()) {
  const route = (method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string,
    run: (account: string, id: string, body: unknown) => unknown) => {
    app.route<{ Params: AccountParams; Body: unknown }>({ method, url: '/assistant/:account' + path,
      handler: req => run(req.params.account, req.params.id, req.body) });
  };
  route('GET', '', account => store.state(account));
  route('GET', '/ai/status', account => { store.state(account); return claude.status(); });
  route('POST', '/understand', async (account, _, raw) => {
    const state = store.state(account);
    const body = raw as Record<string, unknown>;
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k => !['text','dataUrl','filename','selfName','consent'].includes(k))) throw new AssistantError(400,'INVALID_REQUEST','Nội dung Claude không hợp lệ.');
    if (body.consent !== true) throw new AssistantError(400,'CLOUD_CONSENT_REQUIRED','Cần đồng ý gửi nội dung đã chọn tới Claude.');
    if (body.selfName !== undefined && (typeof body.selfName !== 'string' || body.selfName.length > 80)) throw new AssistantError(400,'INVALID_REQUEST','Tên của bạn không hợp lệ.');
    const selfName = (body.selfName as string | undefined)?.trim() ?? '';
    if (body.text !== undefined && body.dataUrl !== undefined) throw new AssistantError(400,'INVALID_REQUEST','Chọn đoạn chat hoặc ảnh cho mỗi lần đọc.');
    let text: string | undefined, image: string | undefined, imageHash: string | undefined;
    if (body.dataUrl !== undefined) {
      if (typeof body.dataUrl !== 'string' || typeof body.filename !== 'string') throw new AssistantError(400,'INVALID_IMAGE','Ảnh không hợp lệ.');
      const match = body.dataUrl.match(/^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) throw new AssistantError(400,'INVALID_IMAGE','Chỉ hỗ trợ PNG/JPEG.');
      ({ image, imageHash } = await prepareVisionScreenshot({ fileName: body.filename, mimeType: match[1], dataBase64: match[2], selfName }));
    } else {
      if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 8000) throw new AssistantError(400,'INVALID_REQUEST','Nhập đoạn chat từ 1 đến 8000 ký tự.');
      text = body.text;
    }
    const result = await claude.extract({ text, image, selfName, today: state.plan.today });
    return store.claudeProposals(account, result.debts, result.model, image ? 'screenshot' : 'chat', selfName, imageHash);
  });
  route('POST', '/narration', async (account, _, raw) => {
    const body = raw as Record<string,unknown>;
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k => !['kind','id'].includes(k)) || !['salary','brake'].includes(body.kind as string) || typeof body.id !== 'string') throw new AssistantError(400,'INVALID_REQUEST','Chọn lời gọi hoặc lời Phanh Tay hợp lệ.');
    const state = store.state(account), kind = body.kind as 'salary' | 'brake';
    const call = state.salaryCalls.find(row => row.id === body.id && ['ringing','answered'].includes(row.status));
    const purchase = state.purchases.find(row => row.id === body.id && ['preview','held'].includes(row.status));
    const factualText = kind === 'salary' ? call?.message : purchase?.assessment.consequence;
    if (!factualText) throw new AssistantError(409,'NARRATION_UNAVAILABLE','Mục này đã kết thúc hoặc không còn khả dụng.');
    const wording = await claude.wording(kind), current = store.state(account);
    if (current.plan.revision !== state.plan.revision || current.balance !== state.balance
      || kind === 'brake' && (!current.purchases.some(row => row.id === body.id && ['preview','held'].includes(row.status)) || current.purchases.find(row => row.id === body.id)?.assessment.id !== purchase?.assessment.id)
      || kind === 'salary' && !current.salaryCalls.some(row => row.id === body.id && ['ringing','answered'].includes(row.status))) throw new AssistantError(409,'STALE_NARRATION','Dữ liệu đã thay đổi. Hãy đọc lại thông tin hiện tại.');
    return { provider: 'claude', model: claude.status().model, opening: wording.opening, factualText, closing: wording.closing,
      text: `${wording.opening} ${factualText} ${wording.closing}` };
  });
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
