import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:5173', browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined, trace: 'retain-on-failure' },
  webServer: [
    {
      command: `uv run ${process.env.SPEECH_REAL==='1'?'--extra speech':''} ${process.env.COMMERCE_REAL==='1'?'--extra intelligence':''} --project ../backend uvicorn app.main:app --app-dir ../backend --host 127.0.0.1 --port 8000 --ws-max-size 131072`,
      url: 'http://127.0.0.1:8000/api/health',
      env: { ...(process.env.COMMERCE_FAILURE==='1'?{BC_COMMERCE_MODELS_DIR:'/private/tmp/borderless-intentionally-missing-commerce'}:{}), ...(process.env.SPEECH_FAILURE==='1'?{BC_SPEECH_MODELS_DIR:'/private/tmp/borderless-intentionally-missing-models'}:{}), BC_RATE_SNAPSHOT_PATH: join(tmpdir(), `borderless-e2e-rates-${randomUUID()}.json`), BC_DB_PATH: join(tmpdir(), `borderless-e2e-${randomUUID()}.sqlite3`) },
      reuseExistingServer: false,
    },
    { command: 'pnpm dev', url: 'http://127.0.0.1:5173', reuseExistingServer: false },
  ],
});
