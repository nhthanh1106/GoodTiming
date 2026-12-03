import Fastify from 'fastify';
import cors from '@fastify/cors';
import { LedgerError, openLedger, type TransferInput } from './ledger.js';
import { AssistantError } from './cashflow-errors.js';
import { registerCashflowRoutes } from './cashflow-routes.js';
import type { ClaudeClient } from './cashflow-claude.js';

export function buildServer(database: string, allowedOrigins: string[] = [], claude?: ClaudeClient) {
  const app = Fastify({ bodyLimit: 12 * 1024 * 1024, ajv: { customOptions: { coerceTypes: false, removeAdditional: false } } });
  const ledger = openLedger(database);
  app.addHook('onClose', async () => ledger.close());
  app.register(cors, { origin: allowedOrigins, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] });
  app.setErrorHandler((error, req, reply) => {
    if (error instanceof LedgerError || error instanceof AssistantError) return reply.code(error.status).send({ code: error.code, message: error.message });
    if (error instanceof Error && 'statusCode' in error && error.statusCode === 413) return reply.code(413).send({ code: 'PAYLOAD_TOO_LARGE', message: 'Ảnh tải lên vượt giới hạn dung lượng cho phép.' });
    if (error instanceof Error && (('validation' in error && error.validation) || ('statusCode' in error && error.statusCode === 400))) {
      return reply.code(400).send({ code: 'INVALID_REQUEST', message: 'Dữ liệu giao dịch demo không hợp lệ.' });
    }
    req.log.error(error);
    return reply.code(500).send({ code: 'INTERNAL_ERROR', message: 'Ví demo gặp lỗi. Bạn có thể thử lại.' });
  });
  app.get('/health', async () => ({ status: 'ok', demo: true }));
  app.get('/accounts', async () => ledger.accounts());
  app.get<{ Params: { account: string } }>('/accounts/:account/history', async req => ledger.history(req.params.account));
  app.get<{ Params: { id: string } }>('/transfers/:id', async req => ledger.detail(req.params.id));
  app.post('/reset', async () => ledger.reset());
  registerCashflowRoutes(app, ledger.assistant, ledger.accounts, claude);
  app.post<{ Body: TransferInput; Headers: { 'idempotency-key': string } }>('/transfers', {
    schema: {
      headers: {
        type: 'object', required: ['idempotency-key'],
        properties: { 'idempotency-key': { type: 'string', minLength: 1, maxLength: 128, pattern: '^[A-Za-z0-9_-]+$' } },
      },
      body: {
        type: 'object', additionalProperties: false, required: ['sender', 'recipient', 'amount', 'note'],
        properties: {
          sender: { type: 'string', minLength: 1, maxLength: 32 },
          recipient: { type: 'string', minLength: 1, maxLength: 32 },
          amount: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER },
          note: { type: 'string', maxLength: 120 },
        },
      },
    },
  }, async (req, reply) => {
    const { transfer, replayed } = ledger.transfer(req.body, req.headers['idempotency-key']);
    return reply.code(replayed ? 200 : 201).send(transfer);
  });
  return app;
}
