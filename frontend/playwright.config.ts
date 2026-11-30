import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

const frontendPort = Number(process.env.BC_TEST_FRONTEND_PORT || 5173);
const backendPort = Number(process.env.BC_TEST_BACKEND_PORT || 8000);
const frontendOrigin = `http://127.0.0.1:${frontendPort}`;
const backendOrigin = `http://127.0.0.1:${backendPort}`;
process.env.BC_TEST_FRONTEND_ORIGIN = frontendOrigin;

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  use: { baseURL: frontendOrigin, browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined, trace: 'retain-on-failure' },
  webServer: [
    {
      command: `uv run ${process.env.SPEECH_REAL==='1'?'--extra speech':''} ${process.env.COMMERCE_REAL==='1'?'--extra intelligence':''} --project ../backend uvicorn app.main:app --app-dir ../backend --host 127.0.0.1 --port ${backendPort} --ws-max-size 131072`,
      url: `${backendOrigin}/api/health`,
      env: { BC_ALLOWED_ORIGINS: JSON.stringify([frontendOrigin]), ...(process.env.COMMERCE_FAILURE==='1'?{BC_COMMERCE_MODELS_DIR:'/private/tmp/borderless-intentionally-missing-commerce'}:{}), ...(process.env.SPEECH_FAILURE==='1'?{BC_SPEECH_MODELS_DIR:'/private/tmp/borderless-intentionally-missing-models'}:{}), BC_RATE_SNAPSHOT_PATH: join(tmpdir(), `borderless-e2e-rates-${randomUUID()}.json`), BC_DB_PATH: join(tmpdir(), `borderless-e2e-${randomUUID()}.sqlite3`) },
      reuseExistingServer: false,
    },
    { command: `pnpm exec vite --host 127.0.0.1 --port ${frontendPort} --strictPort`, url: frontendOrigin, env: { BACKEND_ORIGIN: backendOrigin }, reuseExistingServer: false },
  ],
});
