import { defineConfig } from '@playwright/test'
import core from '../playwright.config.ts'

// The same browsers and settings as the core. Only the folder and the build are its own.
export default defineConfig({ ...core, testDir: 'tests', globalSetup: './tests/build.ts' })
