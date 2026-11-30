# TASK-010A integration verification

Verified 2026-11-30 (Asia/Shanghai). Local Chrome loopback alpha; no public deployment.

## History and preservation

Started from accepted main `58a0ca2`. Local safety reference: `safety/task010a-pre-integration-20261130`. Dedicated branch: `codex/task010a-integration`.

- `93207b5`: separate DATA-001 draft package commit.
- `4f88112`: history-preserving merge of exact Virtual Journey milestone `2a1fc77c6dd94f235d74b7f9bfcb383a780d1ed4`.
- `3eeed8b`: history-preserving product-design merge, including exact `7a7a5e7` milestone.

Manually combined Studio, Live and Video conflicts. Kept the design layouts, localized Video labels, stable preview identifiers and stale-playback guard. JourneyControls and the composed preview occupy the Studio scene slot; authoritative simulated draw controls are present in Studio and Viewer. Removed the unsupported viewer cultural-story placeholder. One existing media controller per route retains capture, original microphone, scene composition, speech and teardown ownership. No competing pipeline, invented scene content, automatic sending or additional feature was introduced.

Both feature worktrees were clean on inspection and remain preserved. No reset, force push or history rewriting was used. Untracked DATA-001 was reviewed and committed explicitly; local dependencies, models, environment files, artifacts and worktrees remain excluded.

## Actual verification

| Check | Result |
| --- | --- |
| Full backend, genuine commerce and speech enabled | 115 passed, 12.49 s |
| Full Chrome, genuine commerce and speech enabled | 20 passed, 3 skipped, 2.1 min |
| Separately configured unavailable commerce provider | 1 passed, 9.9 s |
| Separately configured unavailable speech provider | 1 passed, 3.9 s |
| TypeScript + Vite production build | Passed, 62 modules |
| Backend contract export + frontend generated-contract checks | Passed |
| Ruff lint + format | Passed, 47 Python files formatted |
| DATA-001 read-only validator | 29 checks passed; no database or import requests |
| Whitespace/conflict check | Passed |

The three full-suite skips are the opt-in physical-device probe and the two separately configured missing-provider cases; the latter two passed in dedicated runs. Frontend has no separate configured formatter/linter; TypeScript/build and browser/layout assertions are its existing checks.

Full Chrome coverage includes product selection, live startup, independent receive-only viewers, native decoded video/audio, genuine subtitles, independent languages/currencies, exact purchase simulation, private bilingual chat, grounded Copilot, explicit seller-reviewed sending, all four scene kinds, PiP, microphone identity, continuing subtitles, actual draw opt-in/result and termination/route/device/socket cleanup. Responsive assertions cover 1440×1000 and 390×844, with no document overflow. Overview, Intelligence, Studio, Viewer, Copilot and Catalog were visually reviewed using synthetic captures.

Observed scene run: one viewer PC before/after; receiver track IDs unchanged; decoded video frames 12→242; audio bytes 3,246→42,713; audio energy 0.1921→2.4743; viewer capture calls zero; Chinese subtitle observations 1→2 through scene/PiP. These are native media observations with synthetic camera/generated speech, not physical-device acceptance.

Initial restricted backend execution could not access Metal (114 passed, one inference failure); GPU-enabled execution passed all 115. Initial Chrome execution found one TASK-007 test hardcoded to port 5173; it was corrected to honor the existing isolated frontend origin, then the full suite passed. Final screenshot refinement uses viewport captures to avoid Chrome full-page video tiling; a focused journey rerun passed both tests (22.2 s). Model responses were never replaced with canned UI results.

## Reproduction

Install dependencies and both inference extras/models using the root README. Generate the intelligible synthetic speech fixture as documented. From the root:

```sh
COMMERCE_INFERENCE=1 SPEECH_INFERENCE=1 HF_HUB_OFFLINE=1 \
  uv run --project backend --extra speech --extra intelligence pytest backend/tests -q
uv run --project backend ruff check backend scripts
uv run --project backend ruff format --check backend scripts
uv run --project backend python scripts/export_contracts.py --check
uv run --project backend python product-packages/BC-ETH-COFFEE-001/validate.py
pnpm --dir frontend contracts:check
pnpm --dir frontend build
BC_TEST_FRONTEND_PORT=5398 BC_TEST_BACKEND_PORT=8298 \
  PLAYWRIGHT_CHANNEL=chrome COMMERCE_REAL=1 SPEECH_REAL=1 HF_HUB_OFFLINE=1 \
  pnpm --dir frontend test
```

This run reused the existing installed dependencies and offline weights, with standard Node ahead of the app's embedded Node, `UV_NO_SYNC=1`, a writable temporary uv cache and pnpm's pre-run dependency reinstall check disabled. It does not establish a fresh-machine installation. Test servers use separate random temporary SQLite/rate files. Normal product data was not imported or altered. Local detailed logs/metrics remain ignored under `artifacts/task010a/`.

## Publication audit and content boundaries

Every blob reachable from all local refs was enumerated and scanned, including both original feature histories and the safety ref. Checked credential/private-key patterns, token/password assignments, credential-bearing URLs, prohibited paths and unexpected large files. No flagged secret, local environment file, database, recording, model weight, dependency/build cache, nested worktree, identity document or file over 2 MB was found. Binary content comprises 25 synthetic application screenshots and four generated synthetic scene PNGs before final screenshot curation; images were visually inspected. Existing author metadata and historical engineering-report host paths remain unchanged. Pattern scans cannot prove the absence of every possible secret.

DATA-001 contains JSON, documentation and a read-only validator, with no restricted source images or primary documents. Its supplied claims remain unverified; zero exact-product review records, no invented comparables, unknown compliance/culture and blocked journey slots are preserved. **DATA-001 was not imported**, including into test stores. Application tests use their own labeled synthetic fixtures.

The current documentation retains seven curated integrated captures. Earlier feature screenshots remain in their original historical commit because history preservation was required. Brand SVGs are original project assets; model setup scripts and license/attribution notices are retained, with weights excluded. No open-source license was added.

Publication target is only the authenticated owner's private `AchillesJS/borderless-commerce` repository, with `main`, both exact feature milestones and annotated `v0.1.0-alpha`. Source publication does not host or deploy the application.

## Remaining alpha limitations

Physical camera/microphone, venue equipment, noisy-room performance, Safari/Firefox, LAN/NAT/internet, background-tab throttling and production load remain unverified. There is no production authentication, public broadcasting service, payment, real prize, durable media recording or persistent scene CMS. Models can mistranslate or misinterpret; sellers review responses and humans verify facts/media rights. Genuine source research and organizer approval remain pending. All screenshots contain synthetic demonstration inputs; the spoken shirt/$20 fixture is not a claim about the displayed catalog product.
