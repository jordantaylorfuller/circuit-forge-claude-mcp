/**
 * Playwright Configuration for Electron Forge E2E Testing
 *
 * @license MIT
 */

import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',

  // Longer timeout for Electron app startup
  timeout: 180000, // 3 minutes per test

  // Expect timeout for assertions
  expect: {
    timeout: 10000,
  },

  // Run tests serially - Electron can only have one app instance per worker
  fullyParallel: false,
  workers: 1,

  // Fail fast on CI
  forbidOnly: !!process.env.CI,

  // Retry on CI
  retries: process.env.CI ? 2 : 0,

  // Reporter configuration
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'test-results.json' }],
    ['list'],
  ],

  // Output directory for test artifacts
  outputDir: 'test-results',

  use: {
    // Collect trace on first retry
    trace: 'on-first-retry',

    // Screenshot on failure
    screenshot: 'only-on-failure',

    // Video on failure
    video: 'retain-on-failure',

    // Action timeout
    actionTimeout: 30000,
  },

  // Global setup - runs once before all tests
  globalSetup: './tests/e2e/global-setup.ts',
})
