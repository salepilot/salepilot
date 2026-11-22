import { defineConfig, devices } from '@playwright/test';

/** Puerto configurable: permite correr la suite en un worktree sin chocar con otro servidor de desarrollo. */
const PORT = process.env.PORT ?? '3000';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  ...(process.env.CI ? { workers: 1 } : {}),
  reporter: [['html', { open: 'never' }], ['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Desktop projects
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
    {
      name: 'firefox-desktop',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 720 } },
    },
    {
      name: 'webkit-desktop',
      use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 720 } },
    },
    // Mobile projects (360x800)
    {
      name: 'chromium-mobile',
      use: {
        ...devices['Galaxy S8'],
        viewport: { width: 360, height: 800 },
      },
    },
    {
      name: 'firefox-mobile',
      use: {
        viewport: { width: 360, height: 800 },
        userAgent: 'Mozilla/5.0 (Android; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0',
      },
    },
    {
      name: 'webkit-mobile',
      use: {
        viewport: { width: 360, height: 800 },
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      },
    },
  ],
  webServer: {
    command: `npx vite --port=${PORT} --host=0.0.0.0`,
    port: Number(PORT),
    reuseExistingServer: true,
    timeout: 120000,
  },
});
