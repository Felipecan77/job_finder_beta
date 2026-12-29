import { defineConfig } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.JFB_E2E_DIR ??= mkdtempSync(join(tmpdir(), 'jfb-e2e-'));
export default defineConfig({
  testDir: 'e2e', workers: 1, use: { baseURL: 'http://127.0.0.1:4311' },
  // The demo mode: an invented person, fixed answers, and a throwaway folder.
  webServer: { command: 'npm run demo', url: 'http://127.0.0.1:4311', reuseExistingServer: false, env: { JFB_DATA_DIR: process.env.JFB_E2E_DIR } },
});
