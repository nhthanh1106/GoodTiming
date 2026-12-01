import { resolve } from 'node:path';
import baseline from '../../playwright.config';

export default {
  ...baseline,
  testDir: resolve(__dirname, '../../tests'),
  outputDir: resolve(__dirname, '../../test-results/ui-overhaul'),
  webServer: { ...baseline.webServer, reuseExistingServer: true },
};
