/**
 * Playwright Configuration
 * 
 * E2E testing configuration for Clockee multi-tenant SaaS.
 * 
 * Usage:
 *   bunx playwright test              # Run all tests
 *   bunx playwright test --ui         # Run in UI mode
 *   bunx playwright test --project=chromium  # Run on Chromium only
 *   bunx playwright test -g "multi-tenant"   # Run tests matching pattern
 */

import { defineConfig, devices } from '@playwright/test';

const PORT = process.env.PORT || '5173';
const BASE_URL = process.env.CI 
  ? `http://localhost:${PORT}` 
  : `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e/tests',
  
  /** Fail tests on anything inside the clientWidth/clientHeight */
  fullyParallel: true,
  
  /** Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  
  /** Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  
  /** Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  
  /** Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    ['html', { open: 'never' }],
    ['line'],
    ...(process.env.CI ? [['github'] as const] : []),
  ],
  
  /** Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /** Base URL to use in actions like `await page.goto('/')`. */
    baseURL: BASE_URL,
    
    /** Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
    
    /** Screenshot on failure */
    screenshot: 'only-on-failure',
    
    /** Video on failure */
    video: 'retain-on-failure',
    
    /** Maximum time each action can take */
    actionTimeout: 10000,
    
    /** Store auth state (optional - comment out for fresh login tests) */
    // storageState: 'e2e/.auth/user.json',
  },
  
  /** Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
    
    /* Test against mobile viewports. */
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    },
    
    /* Test against branded browsers. */
    {
      name: 'Microsoft Edge',
      use: { ...devices['Desktop Edge'], channel: 'msedge' },
    },
    {
      name: 'Google Chrome',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },
  ],
  
  /** Folder for test artifacts such as screenshots, videos, traces, etc. */
  outputDir: 'e2e/test-artifacts/',
});
