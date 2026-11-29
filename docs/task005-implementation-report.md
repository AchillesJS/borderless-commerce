# TASK-005 implementation report

Verification date: **2026-11-30 (Asia/Shanghai)**. Baseline `022275e` was clean; earlier accepted commits `17b99f9`, `6d467a1`, `7cac3ca` were preserved. This report accompanies the local TASK-005 commit. No remote was configured and nothing was published/pushed. TASK-006 was not started.

## Delivered behavior

A single seller session/native WebRTC source and canonical product now support independent viewer subtitle language, subtitle visibility, display language and currency. Chinese/English manually supplied product fields use visible original-text fallback, without invented translations or changes to evidence/compliance. Product switching updates each viewer's card and estimate while original media and local speech inference continue.

The new localization layer uses six verified retail exponents, exact decimal/rational arithmetic, explicit HALF_UP target rounding, dated/provenanced direct/inverse/shared-base rates, and an atomic offline JSON registry. Canonical prices are unchanged; unknowns, missing rates, unsupported currencies, unverified/rejected data and stale/synthetic snapshots are explicit. Default rates/products remain empty. No SQLite migration or dependency change was needed.

A bound viewer can simulate quantity 1–99 against the current product and quote. The backend recalculates canonical/estimated totals, rejects changed product/rate tokens, sends private receipts only to buyer and seller, deduplicates request IDs and caps the ephemeral ledger at 50. UI and contracts explicitly say simulation/no payment; no personal buyer information, payment service, real order or sales metrics exist. Session termination clears the ledger.

Updated canonical Pydantic → JSON Schema → TypeScript contracts are synchronized. Existing topology, audio adapter, local Whisper/Marian providers, session isolation, origin checks, subtitle revision checks, ping/pong, catalog, atomic imports and SQLite v2 remain. See [localization guide](localization.md), [architecture](architecture.md), [media guide](media-signaling.md), [risks](risks.md), and [README](../README.md).

## Environment and exact verification commands

Verified host: macOS ARM64, Python **3.12.14**, Node **24.22.3**, pnpm **11.25.0**, Google Chrome **158.0.8127.37**. Existing installed speech weights and optional dependencies were reused offline. No lockfile or dependency manifest changed.

Commands below ran from the repository root unless `cd frontend` is shown. This desktop environment needed the standard Node executable and writable uv cache:

```sh
export PATH=/Users/achilles/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH
export UV_CACHE_DIR=/private/tmp/borderless-uv-cache
```

| Command | Actual result |
| --- | --- |
| `git status --short`; `git log -1 --format='%h %s'`; `git remote -v` (before implementation) | Clean; `022275e feat: implement multilingual speech recognition and live translation`; no remote |
| `HF_HUB_OFFLINE=1 SPEECH_INFERENCE=1 uv run --project backend --extra speech pytest backend/tests -q` (baseline) | **74 passed**, 1.34 s; genuine local inference enabled |
| `cd frontend`; `SPEECH_REAL=1 UV_OFFLINE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test` (baseline) | **15 passed, 2 skipped**, 58.4 s |
| `uv sync --project backend --extra speech --frozen --offline` | Passed; checked 47 installed packages; no dependency changes |
| `cd frontend`; `pnpm install --offline --frozen-lockfile` | Passed; already up to date, 148 ms |
| `uv run --project backend ruff check backend scripts` | Passed |
| `uv run --project backend ruff format --check backend scripts` | Passed, 37 files already formatted |
| `uv run --project backend python scripts/export_contracts.py --check` | Passed |
| `cd frontend`; `pnpm contracts`; `pnpm contracts:check`; `pnpm build` | Passed; TypeScript and Vite build, 49 transformed modules |
| `HF_HUB_OFFLINE=1 SPEECH_INFERENCE=1 uv run --project backend --extra speech pytest backend/tests -q` (final) | **94 passed**, 1.69 s, including all accepted backend regressions and genuine inference |
| `cd frontend`; `SPEECH_REAL=1 UV_OFFLINE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test` (complete regression) | **16 passed, 2 skipped**, 1.2 min |
| `cd frontend`; `SPEECH_REAL=1 SPEECH_FAILURE=1 UV_OFFLINE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test --grep 'unavailable real provider'` | **1 passed**, 3.8 s; actual missing-model configuration, media/product controls operational |
| `cd frontend`; `SPEECH_REAL=1 UV_OFFLINE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test --grep 'localized commerce'` (final screenshot capture) | **1 passed**, 23.8 s, including genuine local inference and native media |
| `git diff --exit-code -- backend/pyproject.toml backend/uv.lock frontend/package.json frontend/pnpm-lock.yaml backend/app/database.py` | Passed; these accepted files unchanged |

The two full-suite skips are intentionally separate opt-in host hardware and unavailable-provider cases. The unavailable-provider case was then run successfully as shown. Physical hardware was **not retested/accepted**; prior macOS denial remains pending. This was an offline install verification with existing caches, not a claim of a fresh machine installation or newly downloaded models/browser.

Playwright launched the actual backend command `uv run --extra speech --project ../backend uvicorn app.main:app --app-dir ../backend --host 127.0.0.1 --port 8000 --ws-max-size 131072` and frontend `pnpm dev`, checked health readiness, all existing routes, frontend→backend HTTP and original WebSocket connectivity. It used isolated randomly named temporary SQLite **and rate registry** files. Accepted genuine speech regression still verifies activation, English/Chinese subtitles, language changes, mute/late-output suppression and End cleanup. Deterministic fake providers remain only in backend protocol tests; they are not production fallbacks or genuine-inference evidence.

## Automated coverage added

Twenty additional backend cases (including invalid-rate parameter cases) cover retail exponents (JPY zero/KWD three), large exact amounts, zero versus unknown prices, target rounding, canonical-total-before-conversion, direct/inverse/shared-base paths, missing paths, invalid numbers/metadata/dates/pairs, unverified/rejected/synthetic restrictions, strict >72 h staleness, source preservation, atomic import/replay/conflict/older rejection, simulated disk-replacement failure, registry restart, localized fallback, restricted raster assets, unchanged catalog price/compliance, independent preference revisions, role/identity/session isolation, purchase routing/replay/conflict/quantity/unknown price/changed token/cap and termination cleanup.

The new Chrome scenario uses **synthetic test products and exchange rates**, Chrome-generated video and explicitly generated intelligible English speech. Native browser PCs/WebSockets are instrumented for observation, not replaced by fake transports. It verifies:

1. One seller camera/microphone acquisition and two independent receive-only viewer contexts (zero viewer device acquisitions).
2. Same canonical product, different Chinese/English display and subtitle preferences, independent CNY/USD/RUB choices and correct exact unit/totals.
3. Visible stale/synthetic labels and original-versus-estimated amounts.
4. Genuine Whisper/Marian subtitles in the actual viewer DOM while decoded video/audio RTP continue.
5. Currency/display changes preserve PC identities, receiver track IDs, and subtitle preference requests; product change preserves media and independently recalculates prices/fallback text.
6. Quantity-three canonical CNY 37.02 versus estimated USD 3.70; simulated receipt reaches only buyer/seller, with explicit no-payment confirmation.
7. No product API polling during the observed idle interval; signaling reconnect restores currency/display/subtitle choices; source catalog price stays CNY 12.34; End finishes the session.

Existing catalog/media/speech tests run unchanged. No fixture was imported into the normal app database or normal rate registry.

## Genuine official-rate verification (separate)

Sources inspected: [CBR official daily table](https://www.cbr.ru/eng/currency_base/daily/), [dated CBR XML](https://www.cbr.ru/scripts/XML_daily.asp?date_req=28/11/2026), and [SIX official currency XML](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml). SIX publication 2026-09-17 yielded exponents CNY/USD/RUB/EUR=2, JPY=0, KWD=3. CBR's **effective 2026-11-28** table gave USD→RUB 82.2732, EUR→RUB 90.2948, CNY→RUB 12.3270, JPY 100→RUB 51.6337. These are reference rates, not executable transactions or real-time values. KWD was absent.

Downloaded official source XML was saved outside Git at `/private/tmp/borderless-cbr-daily.xml`; SHA-256 `ddf0cfcad17bc68aaf6e2158f22d094bee5d51f18ddc63efd84c25661084200d`. The following exact preparation/probe commands succeeded:

```sh
uv run --project backend --extra speech python scripts/prepare_cbr_snapshot.py --input /private/tmp/borderless-cbr-daily.xml --output artifacts/task005/cbr-2026-11-28.json --verification-notes 'Compared the downloaded official CBR XML date, CharCode, Value and Nominal against the official daily table; reference rates only, not executable transaction prices.'
uv run --project backend --extra speech python scripts/verify_exchange_snapshot.py --snapshot artifacts/task005/cbr-2026-11-28.json --source-xml /private/tmp/borderless-cbr-daily.xml
```

All **four** normalized pairs matched the source date/values, import/restart passed, and an explicitly synthetic USD 100.00 arithmetic probe produced CNY **667.42**, RUB **8,227.32**, EUR **91.12**, JPY **15,934**; USD remained canonical and KWD returned unavailable. Original price remained USD 100.00. The probe created/deleted a temporary synthetic-product database and never installed data into the normal app. Result: `artifacts/task005/real-rate-verification.json` (ignored). This does not assert any real merchandise price.

## Observed integrated performance

| Observation | Complete regression commerce scenario | Final screenshot scenario |
| --- | --- | --- |
| USD→RUB→USD selectors plus two rendered price responses | 44 ms | 28 ms |
| Capture-end to subtitle present in viewer DOM, median | **798.2 ms** (5 displayed samples) | **735.2 ms** (5 samples) |
| Worst observed displayed-subtitle latency | **1,007.2 ms** | **809.2 ms** |
| Native receiver PC count before/after locale and product changes | 1→1 each viewer | 1→1 each viewer |
| Video decoded frames, viewer 1 / viewer 2 | 234→380 / 229→375 | 248→375 / 244→370 |
| Audio RTP bytes, viewer 1 / viewer 2 | 41,065→66,416 / 40,132→65,457 | 43,545→65,424 / 42,592→64,457 |
| Observed final receiver dimensions / frame rate | 960×540 / 20 FPS each | 960×540 / 20 FPS each |
| Observed maximum inference queue depth | 1 | 1 |
| Model initialization transitions | 1; no restart for preference/product changes | 1; no restart |

Initial integration smoke also passed (four samples: median 935 ms, worst 1,073 ms); an intermediate screenshot run measured 788.5/910.5 ms. The final capture includes an explicit visible ISO rate timestamp assertion. All observed finalized-display latencies stayed below the 3 s typical target. Compared with accepted TASK-004 controlled 734.7/820.7 ms, the complete-regression median/worst were +63.5/+186.5 ms. Short fixture runs vary with segmentation, startup phase and scheduling; this is no causal benchmark or guarantee for physical hardware/venues. No new ten-minute soak was requested/run for TASK-005; the accepted TASK-003 soak is historical evidence only.

The complete and final runs each encountered one short initial price-only segment whose Chinese translation omitted explicit dollar currency. The **existing safety guard rejected it**, reported degraded status and retained English; later complete sentences produced genuine Chinese subtitles. No fabricated replacement was emitted, and media/product controls continued. The test speech's fictional $20 statement is a synthetic inference fixture, not canonical merchandise data; speech never updates the product price/evidence.

Latency uses the actual capture-end timestamp and observed matching text in the viewer DOM, with the accepted silence hangover included. It does not measure physical speech onset, GPU scanout or word alignment. Currency timing includes automation/render overhead for two changes, not an isolated conversion microbenchmark. No external inference/rate request occurred during these offline runs.

## Screenshots and retained local evidence

Final full-page Chrome desktop screenshots were inspected and retained under ignored local artifacts:

- [USD product card with genuine Chinese subtitle](../artifacts/task005/final-ui/viewer-usd-chinese-subtitles.png)
- [CNY product card with genuine English subtitle](../artifacts/task005/final-ui/viewer-cny-english-subtitles.png)
- [Seller with explicit simulated purchase receipt](../artifacts/task005/final-ui/seller-simulation.png)
- Metrics: `artifacts/task005/final-ui/localization-metrics.json` and `artifacts/task005/final-browser-localization-metrics.json`.
- Exact full-suite/backend/unavailable-provider/screenshot logs copied to `artifacts/task005/borderless-task005-*.log`.

These are synthetic camera/test speech/product/rate demonstrations, not screenshots of physical camera acceptance, genuine customers or real purchases. Generated artifacts are deliberately excluded from the commit; source tests/docs reproduce them.

## Acceptance, limitations and decisions

All 15 TASK-005 acceptance criteria passed within the documented local synthetic-media/generated-speech test scope, including the separate official-source registry check. Unknowns/provenance/price preservation, independent preferences, product synchronization, genuine subtitles, private simulated events and synchronized contracts have explicit coverage.

The chosen implementation keeps one optional latest-snapshot JSON file instead of a database migration. It supports only direct/inverse/two-leg shared-base conversion, Chinese/English product display, six retail exponents, manual verification and explicit refresh on unchanged-product edits/rate replacement. No automatic external refresh, full rate-history audit, durable orders, inventory locking or production authentication. Current product/rate hash tokens guard simulation requests; they are not production settlement infrastructure.

Optional chat, Russian model support and prize draw were assessed as additional provider/protocol/quality scope and deferred after completing P0. Existing local English/Chinese behavior was retained. Physical camera/microphone, organizer-provided equipment, LAN/NAT/internet streaming and other browsers remain unverified. Organizer-approved product range, team/language roles, AI-assisted development/presentation and independent-creation compliance still require confirmation. Chinese subtitles alone do not satisfy Chinese commercial presentation/defense requirements. No contestant identity documents are stored.

Secrets, `.env`, databases, model caches, generated audio, artifacts and identity-document paths were checked against existing ignore rules. Dependency lockfiles and database implementation stayed unchanged; tracked/staged files were reviewed before the local commit. No public hosting, payment, fabricated real market data, new AI provider or TASK-006 work was introduced.
