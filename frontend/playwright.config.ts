import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  use: { baseURL: 'http://127.0.0.1:5173', browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined, trace: 'retain-on-failure' },
  webServer: [
    {
      command: 'uv run --project ../backend uvicorn app.main:app --app-dir ../backend --host 127.0.0.1 --port 8000 --ws-max-size 8192',
      url: 'http://127.0.0.1:8000/api/health',
      env: { BC_DB_PATH: 'data/e2e.sqlite3' },
      reuseExistingServer: false,
    },
    { command: 'pnpm dev', url: 'http://127.0.0.1:5173', reuseExistingServer: false },
  ],
});
