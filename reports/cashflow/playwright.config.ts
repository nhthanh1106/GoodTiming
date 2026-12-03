import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import baseline from '../../playwright.config';

export default defineConfig({
  ...baseline,
  testDir: resolve(__dirname, '../../tests'),
  outputDir: resolve(__dirname, '../../test-results/cashflow'),
  webServer: { ...baseline.webServer, cwd: resolve(__dirname, '../..') },
  reporter: [['list'], ['json', { outputFile: resolve(__dirname, 'playwright.json') }]],
});
