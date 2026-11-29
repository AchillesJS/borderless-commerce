# TASK-002 implementation report

Completed November 30, 2026 (Asia/Shanghai) in the existing standalone Borderless Commerce repository. TASK-003 was not started. No external marketplace access, AI, remote repository, publication or push was added.

## Baseline and repository handling

Reviewed the TASK-001 application, schemas, database, tests, startup instructions, architecture, risks and implementation report. Initial Git status contained 42 untracked foundation files and no commits. The existing exclusions covered local environments, data, caches, dependencies and assets; before committing, exclusions were expanded for credential/key files, identity-document directories and passport/visa document filename patterns, SQLite files and test coverage artifacts. Candidate baseline files were text, with no unexpected binaries; an obvious private-key/token-pattern scan found no matching source files. Local `.env`, database, node_modules, build/test outputs and representative key/identity paths were confirmed ignored.

Ran the accepted baseline suite: **6 backend tests passed**, lint/format/contracts passed, frontend build passed, **5 Chrome browser tests passed in 2.6 seconds**. Created local baseline commit **`17b99f9` — `feat: establish Borderless Commerce foundation`** before application changes.

## Delivered implementation

- Extended existing canonical Pydantic contracts for localized products, origin/category/brand/packaging/quantity, unknown price/currency, characteristics/instructions/media/evidence references; added evidence, culture and compliance contracts; extended Review with optional date/rating.
- Added shared `backend/app/catalog/` repository, API and strict CSV importer. Products, evidence, culture, compliance and reviews persist in SQLite. No ORM or new dependency; both lockfiles and dependency manifests are unchanged from TASK-001.
- Added atomic v1→v2 migration retaining the original product table/documents byte-for-byte. Fresh initialization is empty. Foreign keys protect product ownership; application transactions validate same-product evidence collections. Failed DDL and failed imports roll back.
- Added list/detail/create/full-update product endpoints; evidence/review retrieval; culture/compliance retrieval and replacement; JSON product/evidence and UTF-8 CSV review imports. Duplicate IDs produce 409 without partial writes. Missing/cross-product references and invalid data produce 422.
- Added Chinese-first `/catalog` and `/catalog/:productId`, preserving all four module routes. Catalog displays characteristics, integer minor-unit prices/currency, origin, evidence source/status/synthetic labels, cultural knowledge, compliance and review count. Empty/error states and pagination included. API authoring only; UI is deliberately read-only.
- Evidence defaults to unverified. Compliance defaults to unknown and never derives from origin. Decided compliance states require notes and manually verified same-product evidence. Synthetic evidence/reviews cannot support a non-synthetic product; a product's synthetic flag cannot be removed by PUT.
- Regenerated JSON Schema and TypeScript from Pydantic serialization contracts, reused throughout catalog responses/UI. Optional inputs retain FastAPI defaults; serialized outputs include their default/null fields.
- Added three clearly labeled synthetic fixtures, used only by automated tests. Updated README, architecture and risk documentation; added the detailed [data/API guide](product-data.md).

## Verification environment and exact commands

Python **3.12.14**, standard Node **24.22.3**, pnpm **11.25.0**, macOS **arm64**, installed Google Chrome. Used the same local execution workflow as TASK-001. Environment settings needed in this desktop environment:

```sh
export UV_CACHE_DIR=/private/tmp/borderless-uv-cache
export PATH=/Users/achilles/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH
```

The standard Node path avoids the previously documented app-embedded Node native-library restriction. Loopback server/browser execution and local Git metadata writes required granted execution permission. No automatic approval rejection remained unresolved.

Commands below were actually executed. Frontend commands ran in `frontend/`; other commands ran at the repository root.

| Command/check | Observed result |
| --- | --- |
| `uv run --project backend pytest backend/tests -q` | **40 passed in 0.48 seconds**: 6 original tests plus 34 new parameterized cases. One existing Starlette/httpx deprecation warning. |
| `uv run --project backend ruff check backend scripts` | Passed. |
| `uv run --project backend ruff format --check backend scripts` | Passed; 19 files formatted. |
| `uv run --project backend python scripts/export_contracts.py --check` | Passed. |
| `pnpm contracts:check` | Passed; TypeScript synchronized. |
| `pnpm build` | Passed; TypeScript and Vite production build, 43 modules, 275.54 kB JavaScript / 88.02 kB gzip; final Vite build 322 ms. |
| `PLAYWRIGHT_CHANNEL=chrome pnpm test` | **7 passed in 2.8 seconds**, including all 5 unchanged TASK-001 browser tests. Real servers on 8000/5173, fresh temporary SQLite database. |
| `uv sync --project backend --frozen --offline` | Passed; 30 locked dependencies checked. Existing populated cache reused; no fresh internet download needed. |
| `git diff --exit-code -- backend/uv.lock frontend/pnpm-lock.yaml backend/pyproject.toml frontend/package.json` | Passed: no dependency or lockfile changes. |
| `git diff --check` | Passed. |
| `git remote -v` | Empty; no remote configured. |

The browser catalog test starts from an empty database, imports synthetic products/evidence/CSV through the frontend proxy, checks duplicate rejection, follows list→detail, checks labels/facts/counts, reloads, tests unknown-price update display, and captures desktop/mobile screenshots. A separate test covers a missing-product error and return navigation. Mobile width 390 px was checked for horizontal overflow; a mobile viewport capture and desktop detail capture were visually inspected. Screenshots are ignored test outputs, not real product material.

The new backend cases cover fresh initialization, full persistence/update/restart, original v1 document/provenance preservation, idempotent upgrade, failed-DDL rollback, future-version rejection, FK and cross-product reference enforcement, malformed price/currency/synthetic values, null unknowns, compliance support/verification requirements, same-batch/existing duplicate IDs, late-row rollback, malformed/oversized CSV, source/language/original quoted multiline text preservation, optional date/rating, and synthetic identification/separation.

## Additional real process restart verification

Executed:

```sh
uv run --project backend python /private/tmp/borderless-task002-restart.py
```

This session-local verification script created a synthetic v1 database, started real Uvicorn at `127.0.0.1:8001`, checked migration version 2 and exact original product bytes, imported evidence/reviews over HTTP, updated product/culture, confirmed mixed-new/existing duplicate-batch rollback, stopped the process, launched a second Uvicorn process against the same database, and asserted complete detail equality. The result was:

> PASS: real Uvicorn v1→v2 upgrade preserves raw legacy JSON; HTTP imports and rollback; product/evidence/culture/review equality after process restart; compliance remains unknown

Temporary verification data/logs were stored at `/private/tmp/borderless-task002-live-cpxem5y6`; no normal app database was seeded or replaced. Equivalent migration/restart assertions remain in the permanent automated test suite; the session-local script is not a repository dependency. All test servers were stopped after verification.

## Acceptance status

All ten criteria met for the implemented local scope: prior regressions pass; product/evidence survive real process restart; v1 data is preserved; valid imports succeed and invalid imports roll back; catalog works in the browser; shared contracts match; synthetic/unverified labels remain distinct; startup/data/architecture docs are updated; nothing was published remotely.

The TASK-002 local commit uses message `feat: add product knowledge and data layer`. The commit containing this report records the verified implementation; use `git log -2 --oneline` for both commit identifiers.

## Known limitations and decisions

- Evidence verification/approval states are entered assertions, not authenticated certification or legal determinations. No organizer approval is claimed; no tariff status is inferred. Country/language/reference fields are supplied values, not independently authenticated facts.
- Product/culture/compliance PUTs replace values, with no audit history or optimistic concurrency. Evidence/reviews are append-only. Source-stable UUIDs prevent duplicate IDs; different IDs for identical content are not detected automatically. Reassess entered compliance after fact changes.
- Raw v1 JSON is preserved, including legacy `verified_facts` and `evidence_sources`, without promotion to verified evidence. Manually corrupted legacy records or unsupported historical currency codes can require manual correction before catalog reads. No downgrade; keep private backups and do not use v1 code against v2.
- Currency uses an offline official SIX snapshot (publication 2026-09-17, retrieved 2026-11-30); special-purpose codes are included. No currency conversion or inferred decimal formatting. Prices are shown explicitly as minor units.
- JSON imports are limited to 1000 records; CSV to 1000 records/2 MB. Review/evidence reads are unpaginated for the small local dataset. Full production upload/resource controls are out of scope.
- Catalog has no editing/import form. Use the documented local API. No asset upload or evidence fetching is implemented; references render as text.
- Chrome was used; bundled Playwright Chromium was not downloaded/retested in this task. Existing httpx deprecation and color-environment warnings remain. Vite can log EPIPE/ECONNRESET as React development-mode WebSocket connections close during navigation; the ready/ping/pong assertions pass and were also checked before TASK-002 changes.
- Original contest document, organizer equipment/software approval, Chinese presentation/defense and submission receipt remain outside verified software work. Risks are retained in `docs/risks.md`. No AI, speech, translation, analysis, scenes, video transport, recommendations or production deployment was implemented.
