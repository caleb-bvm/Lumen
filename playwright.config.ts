import { defineConfig } from '@playwright/test';
export default defineConfig({
  webServer: { command: 'sh scripts/lumen.sh preview', url: 'http://127.0.0.1:4173', reuseExistingServer: true, timeout: 30000 },
  testDir: './tests/e2e', fullyParallel: false, workers: 1, timeout: 45000,
  use: { baseURL: 'http://127.0.0.1:4173', viewport: { width: 1440, height: 1000 }, headless: true, trace: 'retain-on-failure', launchOptions: { executablePath: process.env.LUMEN_BROWSER_PATH } },
  reporter: [['list'], ['html', { open: 'never' }]],
});
