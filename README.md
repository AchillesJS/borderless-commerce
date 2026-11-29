# Borderless Commerce · 无界商贸

TASK-002 adds the canonical product/evidence data layer and a read-only Product Catalog to the accepted TASK-001 foundation. This standalone modular monolith has no private-project dependencies. Intelligence, Studio, Live and Copilot remain accessible; AI and media features remain deferred. The database is empty by default, with no market data or automatic fixture loading.

## Requirements

- macOS Apple Silicon supported; verified versions and results are in [the TASK-002 implementation report](docs/task002-implementation-report.md).
- Python **3.12** and [uv](https://docs.astral.sh/uv/getting-started/installation/).
- Node.js **22.12+** (Node 24 recommended) and **pnpm 11.25.0**. Install Node and pnpm using their official installers, or use Corepack where available: `corepack enable && corepack prepare pnpm@11.25.0 --activate`.
- Internet for initial dependency/browser downloads. Normal app operation needs no external service, API key, or AI model.

## Install

Run from the repository root. Commands assume `uv`, `node`, and `pnpm` are on PATH.

```sh
uv sync --project backend --frozen
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cd frontend
pnpm install --frozen-lockfile
cd ..
```

The `.env` copies are optional for defaults. Never place credentials in `VITE_` variables: those are public browser values. SQLite initializes automatically at `backend/data/borderless.sqlite3`; no seed data is loaded. Relative `BC_DB_PATH` values resolve under `backend/`.

## Start locally

Terminal 1, repository root:

```sh
uv run --project backend uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --ws-max-size 8192
```

Terminal 2:

```sh
cd frontend
pnpm dev
```

Open **http://127.0.0.1:5173**. The status should read “Backend & SQLite ready”. Visit `/intelligence`, `/studio`, `/live`, `/copilot`, and `/catalog`. The catalog shows an empty state until you create or import products; select a product to open `/catalog/<product-id>`. On Live, click **测试连接 / Send ping** to receive a pong through the Vite WebSocket proxy. Stop each server with Ctrl-C. Add `--reload` to the backend command for development if desired.

```sh
curl --fail http://127.0.0.1:8000/api/health
curl --fail http://127.0.0.1:5173/api/health
```

Both should return `{"status":"ok","database":"ok"}`. FastAPI API docs: http://127.0.0.1:8000/docs. HTTP health is `/api/health`; the WebSocket endpoint is `/api/live/ws`.

## Verify

Stop manually started servers first: browser tests own ports 8000 and 5173 and refuse to reuse existing servers.

```sh
uv run --project backend pytest backend/tests -q
uv run --project backend ruff check backend scripts
uv run --project backend ruff format --check backend scripts
uv run --project backend python scripts/export_contracts.py --check
cd frontend
pnpm contracts:check
pnpm build
pnpm exec playwright install chromium
pnpm test
```

Alternatively, if Google Chrome is already installed, skip the Chromium download and run `PLAYWRIGHT_CHANNEL=chrome pnpm test`. This is the browser path verified for this task. The Chromium download command was attempted but interrupted because the CDN transfer stalled; bundled Chromium execution remains unverified.

Browser tests start real backend and frontend processes, render each direct route, navigate and reload, verify browser health requests, and send a real WebSocket ping through the proxy. They use a new randomly named SQLite file in the system temporary directory for each run, not the normal database. Test files may remain in the system temporary directory until it is cleaned. The Python tests use temporary SQLite files and clearly marked synthetic fixtures.

For a production asset build, `pnpm build` writes `frontend/dist`. `pnpm preview` previews those static assets only; it does **not** proxy the backend. Deployment and production hosting are outside TASK-001. The documented local demonstration uses `pnpm dev` with its API proxy.

## Product data and imports

See [the data/API guide](docs/product-data.md) for complete fields, relationships, import formats and HTTP errors. API docs at `/docs` expose the canonical request models.

- `GET /api/products` lists product summaries, compliance and review counts; `GET /api/products/{id}` returns details, evidence and cultural knowledge.
- `POST /api/products` creates a product; `PUT /api/products/{id}` replaces its editable values using a full Product body. IDs and synthetic classification are immutable.
- `GET /api/products/{id}/evidence` and `GET /api/products/{id}/reviews` retrieve source records.
- `GET`/`PUT /api/products/{id}/culture` and `/compliance` retrieve/manage those records.
- `POST /api/imports/products` and `/api/imports/evidence` accept JSON arrays. `POST /api/imports/reviews` accepts a UTF-8 CSV body with `Content-Type: text/csv`.

Imports are atomic and insert-only. Duplicate IDs return 409 with no batch changes; malformed data or missing/cross-product relationships return 422. Success reports imported count and IDs. Create products before evidence/reviews; then attach evidence IDs with PUT. Unknown facts use null/empty collections, compliance defaults to `unknown`, evidence defaults to `unverified`. Compliance decisions require notes and same-product manually verified evidence; origin never infers tariff eligibility.

Existing TASK-001 databases upgrade automatically on startup without rewriting product documents. Stop the old server and make a private local backup of the database before upgrading; never commit it. Do not run old TASK-001 code against a v2 database. No downgrade is provided. Keep originals/provenance; legacy `verified_facts` are retained without automatic verification.

Synthetic fixtures under `backend/tests/fixtures/` are **automated-test inputs only**. They are never loaded into the normal app. No actual product facts, prices, reviews, tariff decisions or organizer approvals are supplied by this repository. The catalog displays prices in integer minor units with currency, without conversion or assumptions about decimal places.

## Shared contracts

`backend/app/schemas.py` is canonical. JSON Schema and generated TypeScript are checked in under `contracts/`. After changing a Python contract:

```sh
uv run --project backend python scripts/export_contracts.py
cd frontend
pnpm contracts
pnpm contracts:check
```

Contracts cover products, evidence, cultural knowledge, compliance, reviews, catalog responses, viewer preferences, stream events, imports, and health. Prices use integer minor units or explicit null; `synthetic` labeling is required on products, evidence, and reviews. Product currency codes are validated against a bundled ISO 4217 snapshot; language tags are preserved without translation. JSON Schema/TypeScript describe populated API outputs (serialization mode), while FastAPI OpenAPI documents request defaults and validation. Pydantic validates incoming data; TypeScript supplies compile-time types.

## Structure and scope

- `backend/app/modules/`: Intelligence, Studio, Live, Copilot boundaries in one FastAPI process.
- `backend/app/catalog/`: shared product repository, atomic imports, and REST endpoints used across module boundaries.
- `backend/app/database.py`: SQLite bootstrap, transactions, and non-destructive v1→v2 upgrade. Product, evidence, culture, compliance and review persistence; no ORM.
- `frontend/src/modules/`: four independent route screens with a shared application shell.
- `contracts/`: generated language-neutral schema and frontend types.
- `backend/tests/`, `frontend/tests/`: backend integration and browser acceptance coverage.
- [Architecture](docs/architecture.md), [contest and technical risks](docs/risks.md), [TASK-002 verification report](docs/task002-implementation-report.md), [data/API guide](docs/product-data.md), [historical TASK-001 report](docs/implementation-report.md).

No AI, streaming media, subtitles, translation, currency conversion, fabricated research, authentication, or external publishing is included. The UI is Chinese-first with English labels to support preparation; a Chinese presentation and organizer approval still require separate work.

## Troubleshooting

- Download failure: allow access to Python/npm registries and Playwright’s browser CDN; retry installation with the lockfiles. An installed app runs locally without those downloads.
- Restricted cache writes: set `UV_CACHE_DIR` and pnpm's `--store-dir` to a writable directory. For browser caches, use the same `PLAYWRIGHT_BROWSERS_PATH` for install and tests.
- On macOS, a `different Team IDs` native-library error can occur with an app-embedded Node executable. Put a standard Node installation first on PATH; the verified build used standard Node 24.22.3. Do not disable macOS security protections.
- Address already in use: stop the process occupying 8000/5173; strict ports avoid silently serving the wrong app.
- Health fails: check backend logs and SQLite directory permissions. A database health failure returns HTTP 503.
- WebSocket rejected: use the documented frontend origin. When changing frontend port/origin, update the JSON array `BC_ALLOWED_ORIGINS` in `backend/.env`; HTTP CORS and WebSocket origin checks share that setting.
- Reset local data only when no server is running: remove the relevant `backend/data/*.sqlite3` file and matching `-wal`/`-shm` sidecars. This deletes that local database. Tests require no manual reset.
