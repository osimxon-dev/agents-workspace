// End-to-end tests for the built Electron app. Run `pnpm build` first, then `pnpm e2e` from the repo root.
// One worker and no retries: a flaky test must fail loudly, not pass on its second try.
import { defineConfig } from '@playwright/test';

const ci = !!process.env['CI'];

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: ci,
  reporter: ci ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : [['list']],
});
