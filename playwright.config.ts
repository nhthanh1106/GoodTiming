import { defineConfig, devices } from '@playwright/test';

const web = 'http://127.0.0.1:' + (process.env.WALLET_QA_WEB_PORT ?? '8081');

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.ts',
  workers: 1,
  use: { ...devices['Pixel 7'], browserName: 'chromium', baseURL: web },
  webServer: {
    command: 'node tests/serve-demo.mjs',
    url: web,
    reuseExistingServer: false,
    env: { ...process.env, WALLET_RECORDING_CLOCK: '1' },
  },
  reporter: [['list'], ['json', { outputFile: 'reports/cp13/playwright-results.json' }]],
});
