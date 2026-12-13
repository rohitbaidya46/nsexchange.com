import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke tests run against two Vite dev servers with the MSW mock backend:
 *  - :5180 with VITE_COMING_SOON=true (Coming soon + waitlist)
 *  - :5181 with VITE_COMING_SOON=false (full site)
 */
const common = { VITE_ENABLE_MOCKS: 'true', VITE_LAUNCH_AT: '2027-02-19T10:00:00+05:30' };

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    trace: 'off',
    permissions: ['geolocation', 'camera', 'clipboard-read', 'clipboard-write'],
    geolocation: { latitude: 19.076, longitude: 72.8777 },
    timezoneId: 'America/New_York', // prove IST handling doesn't depend on the visitor's zone
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  },
  projects: [
    { name: 'coming-soon', testMatch: /waitlist\.spec\.ts/, use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:5180' } },
    { name: 'app', testIgnore: /waitlist\.spec\.ts/, use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:5181' } },
    { name: 'app-mobile', testMatch: /trade\.spec\.ts/, use: { ...devices['Pixel 7'], baseURL: 'http://localhost:5181' } },
  ],
  webServer: [
    {
      command: 'npx vite --port 5180 --strictPort',
      url: 'http://localhost:5180',
      reuseExistingServer: !process.env.CI,
      env: { ...common, VITE_COMING_SOON: 'true' },
    },
    {
      command: 'npx vite --port 5181 --strictPort',
      url: 'http://localhost:5181',
      reuseExistingServer: !process.env.CI,
      env: { ...common, VITE_COMING_SOON: 'false' },
    },
  ],
});
