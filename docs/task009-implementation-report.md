# TASK-009 implementation report

Date: 2026-11-30 (Asia/Shanghai).

## Scope and isolation

Implemented in `.worktrees/product-design` on `feature/product-design`, starting exactly at `58a0ca28b90986c6400d228d7beaa3fda92159f5`. No merge, push, remote publication, production import or production database mutation was performed. The main checkout and its untracked `product-packages/` were left alone.

Changes are confined to frontend presentation, frontend regression configuration/assertions, brand assets and documentation. `backend/`, `contracts/`, `Session.ts`, `useMedia.ts`, `SpeechAudio.ts` and the PCM worklet have no tracked differences from the accepted baseline. Video.tsx changes are interface-label localization only; its stream attachment, playback and teardown effect is unchanged. ActiveProduct keeps the same quote requests, quantity state and purchase handler.

## Delivered

- Original exchange SVG mark, SVG wordmark, favicon and a restrained Forest/Ivory/Sage/Ink/Earth design system.
- Shared native controls and CSS conventions, typography/spacing tokens, consistent SVG icons, brand, language control, status, empty state, progress, native modal dialog and integration-slot components.
- Seller navigation with Overview, Intelligence, Studio, Copilot and Product Catalog. Overview reports only loaded product records and associated review counts, with honest loading/error/empty states.
- Light analytical interface for actual model results, sentiment counts, aspect tables, supported insights and review disclosures.
- Dark broadcasting interface retaining input selection, camera/mic preparation and toggles, stream lifecycle, viewer links/counts, speech controls/transcript, active product and simulated purchase notifications. Added a local elapsed-live-phase timer. Chat and Copilot share a two-column layout on wide screens.
- Independent responsive viewer with no seller navigation; remote video, personalized subtitles, independently controlled product language/currency, canonical/estimated prices, explicit purchase simulation, chat and inline evidence. Diagnostics start collapsed.
- Copilot keeps question, translation, suggestion, verified sources, review insights and unknown information distinct. Generating/copying a suggestion still does not send a message; the seller explicitly reviews and sends.
- Actual catalog records with local photographs when provided, missing-photo labels, readable canonical prices plus raw minor units, provenance, characteristics, cultural context and recorded compliance status.
- English-default and Simplified Chinese interface selection with local persistence. UI language changes preserve live peer connections/tracks and do not change subtitle, currency or product-language preferences.
- Documented scene, prize and cultural-story presentation slots for TASK-007; shared presentation guidance for TASK-010 without speculative contracts. DATA-001's product preparation remains separate.

## Verification

Final production build: PASS (`tsc --noEmit` and Vite). Generated contracts check: PASS. `git diff --check`: PASS. No generated contract changes.

Browser results: **18 passed, 3 skipped, 0 failed (1.9 minutes)** in the final Chrome run with `COMMERCE_REAL=1 SPEECH_REAL=1`, isolated frontend/backend ports 5299/8199. The three skips are the physical-device probe and the two separately configured missing-model tests.

The browser checks retain the baseline behavioral assertions and add responsive/layout/localization coverage. They exercise atomic imports, persisted evidence, missing product handling, direct navigation, real WebSocket round trips, actual WebRTC frames/audio, independent viewers, product changes without track replacement, currency switching without speech-preference changes, exact minor-unit prices/totals, isolated simulated purchases, reconnect bounds, permission/device failures and resource cleanup. The added language-switch assertion checks the same live peer-connection counts and track IDs before/after changing UI language. The design test checks both viewports, no document overflow, independent viewer navigation, collapsed diagnostics, integration slots, persisted Chinese labels and native dialog dismissal.

Genuine inference checks use the already installed local Qwen, Whisper and Marian models with explicitly synthetic source records/audio/video. They check actual review analysis, source-grounded suggestions, unknown-information handling, private bilingual chat, explicit seller sending and ongoing media/subtitle delivery. No fabricated analysis response is substituted into the product UI.

Testing uses disposable SQLite/rate files and configurable separate ports (`BC_TEST_FRONTEND_PORT`, `BC_TEST_BACKEND_PORT`) to coexist with other tasks. Defaults remain 5173/8000. Browser URLs derive from the selected origin; no application API contract changes were necessary.

Reproduction in an environment with the baseline dependencies and local models:

```sh
cd frontend
pnpm build
pnpm contracts:check
BC_TEST_FRONTEND_PORT=5299 BC_TEST_BACKEND_PORT=8199 \
PLAYWRIGHT_CHANNEL=chrome COMMERCE_REAL=1 SPEECH_REAL=1 \
BC_COMMERCE_MODELS_DIR=/absolute/path/to/models \
BC_SPEECH_MODELS_DIR=/absolute/path/to/models pnpm test
```

On this host, verification reused existing ignored dependency environments, used the bundled runtime Node (the app's own Node rejects the native Rollup library), and set `pnpm_config_verify_deps_before_run=false`, `UV_NO_SYNC=1`, and a writable temporary uv cache. No package manifest or lockfile was changed. Ordinary clean setup should install the pinned dependencies first; local models remain optional for the default suite.

During implementation, obsolete bilingual/exact-label expectations were corrected to reflect the selected language, including the Chinese viewer purchase button. Behavior assertions were retained. A transient development-reload/obsolete-selector run was discarded; the final results above are the acceptance run. Actual screenshot inspection also identified active-video full-page compositor repetition; live captures now use real viewport screenshots and separate response captures, while static screens use full-page captures.

## Visual review and evidence

See [screenshot index](screenshots/README.md). Major screens were captured at 1440×1000 and 390×844 and opened for visual inspection, including Chinese Studio, populated analysis, integrated Copilot and live viewer with actual received test video and genuine translated subtitles. The review checked hierarchy, wrapping, bounds, control access, seller/viewer separation, provenance and simulation labeling. Captures use explicit synthetic fixtures; they are design/regression evidence, not actual business activity.

## Limitations and deliberate boundaries

- Physical cameras/microphones, Safari, Firefox, touch hardware and external-network streaming were not exercised. Chrome uses explicitly generated test video/audio; native WebRTC transport and received frames/audio are real.
- Separate opt-in missing-inference-provider configurations are not part of the final genuine-model run; media permission/device/unsupported/reconnect errors are covered. Existing missing-provider tests remain available.
- Interface labels are localized. Original product/evidence/review text, provider messages, model-generated recommendations and raw enum/provider values retain their source language; independent display-language fallbacks remain visible. Stable accessibility selectors retain English identifiers.
- Real merchandise photography depends on existing local asset records; absent images receive a missing-photo label. No invented photography, products, reviews, market statistics or production seeds were added.
- Overview totals describe at most 500 loaded records, not a global business rollup. The count visibly indicates the cap. Stream time measures the current live phase and restarts after reconnecting into a new phase.
- Scene composition, cultural journeys, prize behavior, media ownership, inference, backend services, database schema and canonical contracts remain outside TASK-009. Slots are presentation reservations only. TASK-010 has no supplied behavioral specification, so integration guidance is limited to shared UI and contract reuse.
- Native control rendering and system font availability vary by platform; no external font service is mandatory. Visual inspection and keyboard/dialog checks do not constitute a formal assistive-technology audit.

The local commit containing this report is the delivery commit; retrieve it with `git rev-parse feature/product-design`.
