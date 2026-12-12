import { defineConfig } from '@playwright/test';

const port = Number(process.env.JITTER_TEST_PORT || 46213);
const baseURL = 'http://127.0.0.1:' + port;
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  timeout: 45000,
  workers: 2,
  reporter: 'list',
  retries: 0,
  use: {
    baseURL,
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/serve.mjs',
    env: { PORT: String(port) },
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    {
      name: 'webkit',
      // Reuse one WebKit worker. A display also allows testing the GTK build on Linux.
      workers: 1,
      use: {
        browserName: 'webkit',
        headless: process.env.JITTER_WEBKIT_HEADED !== '1',
        launchOptions: process.env.JITTER_WEBKIT_BINARY
          ? { executablePath: process.env.JITTER_WEBKIT_BINARY }
          : {},
      },
    },
  ],
});
