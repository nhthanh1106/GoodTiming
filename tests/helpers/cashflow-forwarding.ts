import type { BrowserContext } from '@playwright/test';

/** Forward browser requests to a real isolated local backend, never a mocked response. */
export async function forwardCashflowAPI(context: BrowserContext) {
  const target = 'http://127.0.0.1:' + (process.env.WALLET_QA_API_PORT ?? '3781');
  if (target === 'http://127.0.0.1:43933') return;
  await context.route('http://127.0.0.1:43933/**', async route => {
    const original = new URL(route.request().url());
    await route.continue({ url: target + original.pathname + original.search });
  });
}
