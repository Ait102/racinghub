import { defineConfig, devices } from '@playwright/test';

// E2E runs against the production build served by `vite preview`.
export default defineConfig({
  testDir: 'e2e',
  // visual.spec.ts is opt-in: npm run test:visual
  testIgnore: 'visual.spec.ts',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173/',
    trace: 'retain-on-failure',
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Types are checked by `npm run build`/`tsc` on their own; here only the bundle is needed.
    command: 'npx vite build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    // Retries keep their logic but pause 50 ms instead of seconds (src/api/client.ts).
    env: { VITE_RETRY_BASE_MS: '50' },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
