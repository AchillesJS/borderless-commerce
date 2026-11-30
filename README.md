# Borderless Commerce · 无界商贸

![Borderless wordmark](frontend/public/brand/wordmark.svg)

**Understand markets. Connect cultures. Sell without borders.**

Borderless is a local-first AI-powered cross-border live commerce MVP. Sellers analyze product reviews, broadcast to independent viewers, and review evidence-grounded reply suggestions. Viewers choose their own subtitles, product language and currency, chat privately, and try explicitly simulated purchases and prize draws.

The integrated application combines the accepted catalog, media, speech, localization and commerce baseline with Virtual Journey scene composition and the bilingual Borderless design system. Normal stores start empty. Local Qwen, Whisper and Marian inference requires separately downloaded models; model weights and private research originals are excluded from Git.

### Application preview

These Chrome captures use **synthetic demonstration products, reviews, rates, camera and speech** in isolated test stores. AI results use genuine local inference. Counts describe loaded test records, not business performance; purchases and prizes have no payment or real award.

![Overview](docs/screenshots/overview-desktop.png)
![Local review intelligence](docs/screenshots/intelligence-results-desktop.png)
![Integrated Studio and broadcast controls](docs/screenshots/studio-journey.png)
![Remote scene and presenter picture-in-picture](docs/screenshots/viewer-journey.png)
![Seller-reviewed Copilot reply](docs/screenshots/studio-response-desktop.png)
![Product Catalog](docs/screenshots/catalog-desktop.png)
![Independent mobile viewer](docs/screenshots/viewer-live-mobile.png)

### Architecture and stack

React 19, TypeScript and Vite present the seller workspace and independent viewer. A single Python 3.12/FastAPI process owns catalog persistence in SQLite, WebSocket signaling/chat and bounded local inference. Shared Pydantic contracts generate JSON Schema and TypeScript. Native WebRTC carries composed Canvas video and the original microphone directly between local Chrome peers. Whisper/Marian supply speech and translation; MLX/Qwen supplies review intelligence and grounded seller assistance. No paid AI service is required.

See [architecture](docs/architecture.md), [design system](docs/design-system.md), [Virtual Journey](docs/virtual-journey.md) and [final integration results](docs/task010a-integration-report.md).

## Requirements

- macOS Apple Silicon supported; verified versions and results are in [the TASK-006/008 implementation report](docs/task006-008-implementation-report.md).
- Python **3.12** and [uv](https://docs.astral.sh/uv/getting-started/installation/).
- Node.js **22.12+** (Node 24 recommended) and **pnpm 11.25.0**. Install Node and pnpm using their official installers, or use Corepack where available: `corepack enable && corepack prepare pnpm@11.25.0 --activate`.
- Internet for initial dependency/browser/model downloads. Base catalog/media needs no model; AI subtitles use explicitly installed local weights, with no paid service or API key.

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
uv run --project backend uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --ws-max-size 131072
```

Terminal 2:

```sh
cd frontend
pnpm dev
```

Open **http://127.0.0.1:5173**. The Overview reports backend health and actual loaded catalog records. Visit `/intelligence`, `/studio`, `/live`, `/copilot`, and `/catalog`. The catalog shows an empty state until you create or import products; select a product to open `/catalog/<product-id>`. On Live, click **测试连接 / Send ping** to receive a pong through the Vite WebSocket proxy. Stop each server with Ctrl-C. Add `--reload` to the backend command for development if desired.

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

## Live audiovisual demonstration

Use one backend process and Chrome on the same computer. Camera/microphone access needs localhost/127.0.0.1 or HTTPS and browser/OS permissions. No external STUN/TURN or internet service is used after dependencies are installed.

1. Open `/studio`. Select the desired camera/microphone, then click **启用摄像头与麦克风 / Enable camera & mic**. Grant both permissions and check the muted local preview.
2. Optionally choose an existing catalog product (or leave it unselected). The normal database remains empty until you create/import factual products through the existing API.
3. Click **开始直播 / Start stream**. Copy/open the viewer link in separate Chrome contexts/tabs on this computer.
4. At `/live?session=<id>`, click **加入直播 / Join stream**. The viewer receives the seller's remote audio/video without requesting its own devices. If autoplay is blocked, click **Play audio & video**. Use headphones to avoid feedback.
5. Up to three viewers may join. Studio shows both actual media connections and joined registrations. Change the product during the stream; media connections continue.
6. Mute/unmute or disable/enable camera as needed. Click **End & release devices** to close the session and stop camera/microphone. Studio route changes also release devices. To select different inputs, End/release first.

Viewer Leave releases its PC/socket. A transient viewer signaling failure allows at most three reconnect attempts (1/2/4 seconds); seller signaling loss fails closed and requires an explicit new stream. Restarting the backend loses in-memory session IDs. Do not use multiple backend workers or `--reload` during a live demonstration. No media sessions are written to SQLite; schema remains v2.

Same-machine loopback is the verified target. LAN, NAT/internet, Safari/Firefox, organizer devices and physical capture availability require separate testing. No public exposure or production hosting. [Media/signaling guide](docs/media-signaling.md) explains bounds, lifecycle and the future speech interface; [TASK-003 report](docs/task003-implementation-report.md) records synthetic-media versus hardware observations.

Run audiovisual browser tests with explicit synthetic Chrome camera and sine-wave microphone input:

```sh
cd frontend
PLAYWRIGHT_CHANNEL=chrome pnpm test
# Optional ten-minute two-viewer stability run:
PLAYWRIGHT_CHANNEL=chrome MEDIA_SOAK_SECONDS=600 pnpm test --grep 'real media'
# Separate opt-in host hardware probe (no fake media; may need macOS permissions):
PLAYWRIGHT_CHANNEL=chrome REAL_HARDWARE=1 pnpm test --grep 'host hardware'
```

The media test uses independent browser contexts, native WebRTC, decoded/rendered frame counters and inbound audio RTP/energy statistics. Test-only failure injections do not substitute for positive media transport assertions. Metrics/screenshots are written under ignored `frontend/test-results/`. Recording/export remain unimplemented. The separate explicitly enabled speech path is documented below.

## Local AI speech and subtitles (TASK-004)

English source recognition uses real local Whisper tiny.en; Simplified Chinese translation uses real local Marian OPUS. English subtitles preserve recognized speech. This is finalized **segmented** inference, with configurable silence detection, not token streaming. Models do not start until the seller explicitly enables AI Translation.

Install the optional dependencies and weights once, from the repository root:

```sh
uv sync --project backend --extra speech --frozen
uv run --project backend --extra speech python scripts/setup_speech_models.py
uv run --project backend --extra speech uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --ws-max-size 131072
```

The existing frontend command remains `cd frontend && pnpm dev`. Setup downloads only the selected models (roughly 365 MB), pins Whisper revision and verifies the original Marian archive hash, converts locally and retains its license. Runtime is offline after setup; `.models/`, weights, recordings and caches are ignored. See [speech setup/architecture/licenses](docs/speech-translation.md) for the original archive's **CC BY 4.0** attribution and its discrepancy with the Hugging Face card, model placement, exact bounds and limitations.

Start a normal Studio session and join independent viewers. Viewers select English or 简体中文 and can disable subtitles. In Studio click **Enable AI translation**, wait for ready, briefly pause, then speak English. The adapter consumes the existing microphone track without another getUserMedia call. Subtitles appear below each viewer's remote video. Language/product changes do not restart media. Mute discards partial/pending speech and clears subtitles; End/unmount closes the adapter and invalidates late output. Provider errors preserve the original audiovisual stream.

Unknown/unavailable models produce an error, never example transcripts. Source recognition/translation can make mistakes and does not verify product claims. Russian, Chinese source recognition, partial transcripts and cultural adaptation are not implemented. Physical microphone acceptance remains pending; generated speech tests do not establish organizer equipment compatibility or Chinese presentation compliance.

Genuine offline inference tests (test-only generated English speech, not the media sine wave):

```sh
uv run --project backend --extra speech python scripts/generate_test_speech.py
HF_HUB_OFFLINE=1 SPEECH_INFERENCE=1 uv run --project backend --extra speech pytest backend/tests -q
cd frontend
SPEECH_REAL=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test
SPEECH_REAL=1 SPEECH_FAILURE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test --grep 'unavailable real provider'
```

The generator uses installed macOS Samantha/ffmpeg only to create an explicitly synthetic test fixture outside Git. Other environments can supply a licensed fixture via `SPEECH_FIXTURE`. Default tests use deterministic fake providers only for protocol tests and skip genuine inference unless opted in. [TASK-004 report](docs/task004-implementation-report.md) separates these results and records measured latency/quality/resource limits.

## Localized commercial demonstration (TASK-005)

Use the same startup commands above, with the optional `speech` extra for AI subtitles. No new dependency or SQLite migration is required. Rates start empty and are never invented or fetched at application startup. The default snapshot file is `backend/data/exchange-rates.json`; imports replace it atomically and survive restart. Custom `BC_RATE_SNAPSHOT_PATH` and `BC_PRODUCT_ASSETS_DIR` should be absolute paths.

1. Import factual products using the catalog workflow below; manually entered localizations retain provenance and compliance defaults.
2. Explicitly prepare a dated official reference-rate snapshot. This command needs network **only during preparation** and writes a reviewable file, not normal application data:

   ```sh
   uv run --project backend python scripts/prepare_cbr_snapshot.py --output /private/tmp/borderless-rates.json
   ```

3. Inspect the effective date, [official CBR table](https://www.cbr.ru/eng/currency_base/daily/), source reference, rates and nominal quantities. The file starts **unverified**; conversion requires manual verification notes and `verification_status: "verified"`. After review, either edit those fields or rerun preparation with the inspected XML via `--input` and your actual `--verification-notes`. Do not mark unknown data verified. Import the reviewed snapshot into the running local app:

   ```sh
   curl --fail-with-body -H 'Content-Type: application/json' --data-binary @/private/tmp/borderless-rates.json http://127.0.0.1:8000/api/imports/exchange-rates
   ```

4. Start Studio, select the canonical product and join two independent viewers. Each viewer independently selects **Display language**, **Display currency**, **Subtitle language** and subtitle visibility. Display languages are Chinese/English; currencies are CNY/USD/RUB/EUR/JPY/KWD. A listed currency can have an unavailable rate (the verified CBR snapshot has no KWD quote).
5. Compare original and estimated prices, effective date/source and stale/synthetic labels. Estimates use exact arithmetic; totals multiply canonical unit price × quantity before rounding once. Missing localizations fall back visibly to original text. Missing rates do not become zero. A snapshot older than 72 hours is warned, never called real-time.
6. Choose quantity 1–99 and click **Simulate purchase**. Only the buyer and seller receive the scoped confirmation: **NO PAYMENT / no real sale**. There is no buyer information form or payment integration. An unknown canonical price disables the action. A changed product/rate quote is rejected; change currency/quantity or reload the card before retrying.
7. Switch products during live speech. Cards/prices update while the same media tracks and inference pipeline continue. End releases the accepted media/speech resources and clears the ephemeral simulation ledger.

[Localization guide](docs/localization.md) specifies import format, supported routes/exponents/rounding, image placement, stale policy and simulation limits. Its genuine-source probe is separate from automated synthetic-rate/product tests. Do not import automated-test fixtures into normal application data. Currency estimates establish neither final checkout price, shipping/taxes, tariff eligibility nor settlement. TASK-006/008 adds private bilingual text chat below. Russian subtitles remain deferred. TASK-007 adds the session-scoped simulated prize draw described in [the Virtual Journey guide](docs/virtual-journey.md).

## Commerce Intelligence and seller Copilot (TASK-006/008)

The shared local Qwen2.5-7B-Instruct MLX 4-bit model genuinely analyzes Chinese/English reviews, interprets questions and translates private English↔Simplified Chinese chat. The accepted Whisper/Marian spoken-subtitle pipeline is unchanged. This text-model path currently targets macOS ARM64; actual tests used a 24 GiB Mac. Other hardware/memory budgets are unverified.

```sh
uv sync --project backend --extra speech --extra intelligence --frozen
uv run --project backend --extra speech --extra intelligence python scripts/setup_commerce_model.py
HF_HUB_OFFLINE=1 uv run --project backend --extra speech --extra intelligence uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --ws-max-size 131072
# Frontend remains: cd frontend, then pnpm dev
```

Setup explicitly downloads about 4.30 GB of pinned weights/tokenizers into ignored `.models/commerce-qwen/`, retaining Apache 2.0 license and SHA-256 manifest. No paid API/key or external data transmission. Runtime is offline, with lazy model reuse and bounded execution. Keep **both extras** in AI startup commands; uv otherwise synchronizes only requested dependencies. Set absolute `BC_COMMERCE_MODELS_DIR` for a different model root. Existing speech setup remains necessary for spoken subtitles.

1. Import sourced products/reviews through the canonical catalog. Research data is supplied separately; no genuine reviews are bundled. On `/intelligence`, select a product and explicitly **Analyze reviews**. The UI shows progress, true sample size, sentiment distribution, aspects, findings/needs/objections, supporting original reviews and talking-point suggestions. The MVP rejects more than 50 reviews/product or a review exceeding 3,000 characters without modifying originals. Empty collections do not run inference.
2. Inspect sources and limitations. Counts/proportions are computed deterministically from validated per-review results. Small samples and synthetic tests are not representative Chinese market research. Latest reports are cached in memory for up to 16 products, tagged with fingerprints/model/version/time; changed review collections become stale and require reanalysis. SQLite stays v2.
3. On `/copilot`, select a product and ask a preparation question. The model interprets ordinary questions; factual drafts quote only matching same-product **verified evidence**, with evidence IDs shown. Missing evidence produces explicit uncertainty. Legacy `verified_facts`, review opinions, transcripts and entered cultural notes do not establish verified claims. Sensitive health/certification/tariff requests use an explicitly labeled conservative safety policy, not a fabricated AI answer.
4. Start Studio and join independent viewers. A viewer chooses chat message language and sends a question; originals arrive immediately, translations separately. Seller selects the question, requests Copilot help, reviews sources, optionally clicks **Copy draft, do not send**, edits, then explicitly **Send message**. No auto replies. Viewer conversations are private to that viewer and seller; text chat language is separate from subtitle/display/currency choices.
5. Studio live insights count actual retained viewer messages/topics only. They never become market reviews or real sales. Translation/model failures preserve originals, audiovisual media, spoken subtitles, currency cards and simulated purchases. End clears session chat and cancels late updates. Review analysis cache is intentionally not durable across restart.

[Commerce guide](docs/commerce-intelligence.md) covers setup/license, API, extraction/grounding safeguards, queue/history bounds and limitations. Genuine verification:

```sh
COMMERCE_INFERENCE=1 SPEECH_INFERENCE=1 HF_HUB_OFFLINE=1 uv run --project backend --extra speech --extra intelligence pytest backend/tests -q -s
cd frontend
COMMERCE_REAL=1 SPEECH_REAL=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test
COMMERCE_REAL=1 COMMERCE_FAILURE=1 SPEECH_REAL=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test --grep 'unavailable commerce provider'
COMMERCE_REAL=1 SPEECH_REAL=1 SPEECH_FAILURE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test --grep 'unavailable real provider'
```

These require the installed models and the existing generated intelligible speech fixture. Tests isolate synthetic review/product/evidence/rate records in temporary databases; they are not actual customer research. [Implementation report](docs/task006-008-implementation-report.md) records real versus mock results, observed latency, screenshots and known quality limits. Russian/Chinese-source speech expansion and autonomous selling remain outside the MVP.

## Virtual Journey and simulated draw (TASK-007)

Studio can explicitly import a reviewed product-associated scene manifest and broadcast local product/origin/process/cultural images, optionally with presenter picture-in-picture. The actual outgoing Canvas video track stays attached while scenes change; the original microphone, local speech adapter and subtitles continue. Return to camera or change products to clear the previous scene. Normal content starts empty; no cultural history or product research is generated. Seller-controlled simulated draws accept only explicit connected-viewer opt-ins, choose a random participant and clear on session end. See [interfaces/import instructions and TASK-009/010 integration](docs/virtual-journey.md) and [verification report](docs/task007-implementation-report.md).

## Product data and imports

See [the data/API guide](docs/product-data.md) for complete fields, relationships, import formats and HTTP errors. API docs at `/docs` expose the canonical request models.

- `GET /api/products` lists product summaries, compliance and review counts; `GET /api/products/{id}` returns details, evidence and cultural knowledge.
- `POST /api/products` creates a product; `PUT /api/products/{id}` replaces its editable values using a full Product body. IDs and synthetic classification are immutable.
- `GET /api/products/{id}/evidence` and `GET /api/products/{id}/reviews` retrieve source records.
- `GET`/`PUT /api/products/{id}/culture` and `/compliance` retrieve/manage those records.
- `POST /api/imports/products` and `/api/imports/evidence` accept JSON arrays. `POST /api/imports/reviews` accepts a UTF-8 CSV body with `Content-Type: text/csv`.

Imports are atomic and insert-only. Duplicate IDs return 409 with no batch changes; malformed data or missing/cross-product relationships return 422. Success reports imported count and IDs. Create products before evidence/reviews; then attach evidence IDs with PUT. Unknown facts use null/empty collections, compliance defaults to `unknown`, evidence defaults to `unverified`. Compliance decisions require notes and same-product manually verified evidence; origin never infers tariff eligibility.

Existing TASK-001 databases upgrade automatically on startup without rewriting product documents. Stop the old server and make a private local backup of the database before upgrading; never commit it. Do not run old TASK-001 code against a v2 database. No downgrade is provided. Keep originals/provenance; legacy `verified_facts` are retained without automatic verification.

Synthetic fixtures under `backend/tests/fixtures/` are **automated-test inputs only**. They are never loaded into the normal app. The separate [DATA-001 draft package](product-packages/BC-ETH-COFFEE-001/README.md) retains unverified supplied claims; it is not imported, verified research or organizer approval. The catalog preserves canonical prices in integer minor units. Live product cards additionally format supported retail currencies and show separately labeled estimates; unknown prices remain unknown.

## Shared contracts

`backend/app/schemas.py` is canonical. JSON Schema and generated TypeScript are checked in under `contracts/`. After changing a Python contract:

```sh
uv run --project backend python scripts/export_contracts.py
cd frontend
pnpm contracts
pnpm contracts:check
```

Contracts cover products, evidence, cultural knowledge, compliance, reviews, catalog responses, viewer preferences, stream events, imports, exchange-rate snapshots, exact monetary quotes, simulated purchase receipts, and health. Prices use integer minor units or explicit null; `synthetic` labeling is required on products, evidence, and reviews. Product currency codes are validated against a bundled ISO 4217 snapshot; language tags are preserved without translation. JSON Schema/TypeScript describe populated API outputs (serialization mode), while FastAPI OpenAPI documents request defaults and validation. Pydantic validates incoming data; TypeScript supplies compile-time types.

## Structure and scope

- `backend/app/modules/`: Intelligence, Studio, Live, Copilot boundaries in one FastAPI process.
- `backend/app/intelligence/`: shared local model/extraction, deterministic aggregation, grounded retrieval and private chat coordinator; no autonomous sending.
- `backend/app/localization/`: explicit local rate registry, exact monetary conversion and localized product projections; no runtime rate network request.
- `backend/app/catalog/`: shared product repository, atomic imports, and REST endpoints used across module boundaries.
- `backend/app/database.py`: SQLite bootstrap, transactions, and non-destructive v1→v2 upgrade. Product, evidence, culture, compliance and review persistence; no ORM.
- `frontend/src/modules/`: seller routes with a shared application shell and a separate viewer layout.
- `contracts/`: generated language-neutral schema and frontend types.
- `backend/tests/`, `frontend/tests/`: backend integration and browser acceptance coverage.
- [Commerce intelligence guide](docs/commerce-intelligence.md), [TASK-006/008 report](docs/task006-008-implementation-report.md), [TASK-005 report](docs/task005-implementation-report.md), [localization guide](docs/localization.md), [Architecture](docs/architecture.md), [contest and technical risks](docs/risks.md), [TASK-004 verification report](docs/task004-implementation-report.md), [speech guide](docs/speech-translation.md), [TASK-003 report](docs/task003-implementation-report.md), [TASK-002 report](docs/task002-implementation-report.md), [media/signaling guide](docs/media-signaling.md), [data/API guide](docs/product-data.md), [historical TASK-001 report](docs/implementation-report.md).

The interface defaults to English with a persistent Simplified Chinese option. TTS, AI dubbing, real payments/prizes, production authentication, media-server broadcasting and public hosting remain unimplemented. Physical-device, venue, other-browser and internet acceptance are unverified. Product facts, media rights and organizer eligibility require human review. This is an alpha local demonstration, not production-ready software. No open-source license has been granted; model attribution is documented separately.

## Troubleshooting

- Download failure: allow access to Python/npm registries and Playwright’s browser CDN; retry installation with the lockfiles. An installed app runs locally without those downloads.
- Restricted cache writes: set `UV_CACHE_DIR` and pnpm's `--store-dir` to a writable directory. For browser caches, use the same `PLAYWRIGHT_BROWSERS_PATH` for install and tests.
- On macOS, a `different Team IDs` native-library error can occur with an app-embedded Node executable. Put a standard Node installation first on PATH; the verified build used standard Node 24.22.3. Do not disable macOS security protections.
- Address already in use: stop the process occupying 8000/5173; strict ports avoid silently serving the wrong app.
- Speech unavailable: install the `speech` extra, run explicit model setup, then restart with `--extra speech`. Inspect Studio status; WebRTC and catalog continue even if models are unavailable.
- Health fails: check backend logs and SQLite directory permissions. A database health failure returns HTTP 503.
- WebSocket rejected: use the documented frontend origin. When changing frontend port/origin, update the JSON array `BC_ALLOWED_ORIGINS` in `backend/.env`; HTTP CORS and WebSocket origin checks share that setting.
- Reset local data only when no server is running: remove the relevant `backend/data/*.sqlite3` file and matching `-wal`/`-shm` sidecars. This deletes that local database. Tests require no manual reset.
