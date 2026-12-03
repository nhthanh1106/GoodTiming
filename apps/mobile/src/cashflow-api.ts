import type { AssistantState, CashEventInput, CashPlan, Feedback, Purchase, PurchaseInput, MerchantIntent, PurchaseContext } from '../../backend/src/cashflow-types';
export type { AssistantState, Assessment, CashEvent, CashEventInput, CashPlan, Feedback, Forecast, ForecastDay,
  Proposal, Purchase, PurchaseContext, PurchaseInput, Reminder, SalaryCall, PocketAllocation, LearningModel, MerchantIntent } from '../../backend/src/cashflow-types';

const baseUrl = (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:3781').replace(/\/+$/, '');
export class AssistantError extends Error {
  constructor(message: string, readonly code: string, readonly status: number) { super(message); }
}
async function request<T>(account: string, path = '', method = 'GET', body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/assistant/${encodeURIComponent(account)}${path}`, {
      method, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch { throw new AssistantError('Chưa kết nối được với máy chủ. Dữ liệu đã lưu vẫn được giữ. Hãy thử lại.', 'NETWORK', 0); }
  const value = await response.json().catch(() => null);
  if (!response.ok) throw new AssistantError(value?.message ?? 'Chưa thực hiện được. Hãy thử lại.', value?.code ?? 'REQUEST_FAILED', response.status);
  return value as T;
}
export const assistantApi = {
  aiStatus: (account: string) => request<{configured: boolean; model: string | null; provider: string}>(account, '/ai/status'),
  understand: (account: string, input: {text?: string; dataUrl?: string; filename?: string; selfName?: string; consent: boolean}) => request<AssistantState>(account, '/understand', 'POST', input),
  narration: (account: string, kind: 'salary' | 'brake', id: string) => request<{text: string; factualText: string}>(account, '/narration', 'POST', {kind,id}),
  state: (account: string) => request<AssistantState>(account),
  plan: (account: string, input: Pick<CashPlan, 'payday' | 'reserve' | 'autoRemind'>) => request<AssistantState>(account, '/plan', 'PUT', input),
  add: (account: string, input: CashEventInput) => request<AssistantState>(account, '/events', 'POST', input),
  edit: (account: string, id: string, input: Partial<CashEventInput>) => request<AssistantState>(account, '/events/' + encodeURIComponent(id), 'PATCH', input),
  remove: (account: string, id: string) => request<AssistantState>(account, '/events/' + encodeURIComponent(id), 'DELETE'),
  settle: (account: string, id: string, key: string) => request<AssistantState>(account, '/events/' + encodeURIComponent(id) + '/settle', 'POST', { key }),
  extract: (account: string, text: string) => request<AssistantState>(account, '/extract', 'POST', { text }),
  extractImage: (account: string, input: { dataUrl: string; filename: string; selfName?: string }) => request<AssistantState>(account, '/extract-image', 'POST', input),
  receiveSalary: (account: string, amount: number, key: string) => request<AssistantState>(account, '/salary/receive', 'POST', { amount, key }),
  salaryAction: (account: string, id: string, action: 'answer' | 'dismiss' | 'done') => request<AssistantState>(account, '/salary/calls/' + encodeURIComponent(id) + '/action', 'POST', { action }),
  lockPockets: (account: string, eventIds: string[], key: string) => request<AssistantState>(account, '/pockets/lock', 'POST', { eventIds, key }),
  releasePocket: (account: string, eventId: string, key: string) => request<AssistantState>(account, '/pockets/release', 'POST', { eventId, key }),
  resetLearning: (account: string) => request<AssistantState>(account, '/learning/reset', 'POST', {}),
  refund: (account: string, id: string, key: string, reason: 'changed-mind' | 'fault' | 'other') => request<AssistantState>(account, '/purchases/' + encodeURIComponent(id) + '/refund', 'POST', { key, reason }),
  merchantIntent: (account: string, id: string) => request<MerchantIntent>(account, '/merchant/intents/' + encodeURIComponent(id)),
  openMerchantIntent: (account: string, id: string) => request<Purchase>(account, '/merchant/intents/' + encodeURIComponent(id) + '/open', 'POST', {}),
  createMerchantIntent: (account: string, input: { title: string; amount: number; context: PurchaseContext; returnUrl: string }) => request<MerchantIntent>(account, '/merchant/intents', 'POST', input),
  confirm: (account: string, id: string, input: CashEventInput) => request<AssistantState>(account, '/proposals/' + encodeURIComponent(id) + '/confirm', 'POST', input),
  dismiss: (account: string, id: string) => request<AssistantState>(account, '/proposals/' + encodeURIComponent(id) + '/dismiss', 'POST', {}),
  recurring: (account: string) => request<AssistantState>(account, '/recurring', 'POST', {}),
  batch: (account: string, input: { kind: 'installments' | 'group'; title: string; total: number; date: string; count: number; parties?: string[]; direction?: 'in' | 'out' }) => request<AssistantState>(account, '/events/batch', 'POST', input),
  preview: (account: string, input: PurchaseInput) => request<Purchase>(account, '/purchases/preview', 'POST', input),
  decide: (account: string, id: string, choice: 'hold' | 'buy' | 'cancel', assessmentId: string, key: string) => request<AssistantState>(account, '/purchases/' + encodeURIComponent(id) + '/decision', 'POST', { choice, assessmentId, key }),
  feedback: (account: string, id: string, kind: Feedback['kind'], reason: string) => request<AssistantState>(account, '/purchases/' + encodeURIComponent(id) + '/feedback', 'POST', { kind, reason }),
  reminders: (account: string) => request<AssistantState>(account, '/reminders/run', 'POST', {}),
  scenario: (account: string, name: 'rent-risk' | 'comfortable' | 'already-short') => request<AssistantState>(account, '/scenario', 'POST', { name }),
};
