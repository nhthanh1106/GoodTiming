export type Account = { id: string; name: string; balance: number };
export type TransferInput = { sender: string; recipient: string; amount: number; note: string };
export type Transfer = TransferInput & { id: string; createdAt: string };
const baseUrl = (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:3781').replace(/\/+$/, '');

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(baseUrl + path, options);
  } catch {
    throw new Error('Chưa kết nối được với máy chủ. Hãy thử lại.');
  }
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message ?? 'Ví Mầm gặp lỗi. Hãy thử lại.');
  }
  return response.json();
}

export const api = {
  accounts: () => request<Account[]>('/accounts'),
  history: (account: string) => request<Transfer[]>('/accounts/' + encodeURIComponent(account) + '/history'),
  detail: (id: string) => request<Transfer>('/transfers/' + encodeURIComponent(id)),
  reset: () => request<Account[]>('/reset', { method: 'POST' }),
  send: (input: TransferInput, key: string) => request<Transfer>('/transfers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(input),
  }),
};
