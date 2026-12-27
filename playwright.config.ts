import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

// tests/open.ts uses a part of Node that is still marked experimental. Each worker would say so.
process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS ?? ''} --disable-warning=ExperimentalWarning`

export default defineConfig({
  testDir: 'tests',
  globalSetup: './tests/build.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // The second one writes the time of each test, for `npm run test:slow`. The second package uses these settings from its own folder.
  reporter: [['list'], [fileURLToPath(new URL('./scripts/tests/times.ts', import.meta.url))]],
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
})
