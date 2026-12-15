import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  workers: 1,
  timeout: 45000,
  expect: { timeout: 8000 },
  reporter: 'list',
  outputDir: 'test-results/ui',
  use: {
    actionTimeout: 8000,
    baseURL: 'http://127.0.0.1:4176',
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
  },
  globalSetup: './tests/server.mjs',
});
