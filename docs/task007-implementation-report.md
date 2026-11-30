# TASK-007 implementation report

Date: 2026-11-30 (Asia/Shanghai). Implemented in the actual local Borderless Commerce repository, in isolated worktree `.worktrees/virtual-journey`, branch `feature/virtual-journey`, created directly from `58a0ca28b90986c6400d228d7beaa3fda92159f5`. No merge or push is authorized or performed. The original worktree's unrelated `product-packages/` content is untouched.

## Delivered behavior

A persistent browser-native Canvas video track is created with media preparation and sent to actual remote WebRTC viewers. Live camera, product showcase, origin/geography, production process, cultural story, presenter picture-in-picture and return to camera use this same track. Camera acquisition, original microphone ownership and the existing speech/subtitle pipeline remain intact. No scene transition creates an offer, replaces a track, renegotiates or restarts a peer. Product snapshots reset the video to camera immediately; React drops the previous manifest. Stale imports/image decoding cannot reapply previous content. End/unmount/device-ended/signaling failure reach the existing stop path, disposing the Canvas timer/track/video/image resources and then the original devices.

The seller explicitly imports a product-specific versioned manifest. Local raster assets, stable IDs, localized titles/descriptions, attribution and same-product verified evidence are validated. Normal content starts empty. Synthetic images/products/audio are automated-test fixtures only and are visibly labeled. Evidence association does not automatically verify the prose, media rights or cultural history. No DATA-001 research or TASK-009 redesign is included.

The server holds one simulated draw per session. Seller start/close, explicit actual-viewer opt-in, idempotent participation, random winner from the retained participant list, empty result, departure, late result delivery, stale IDs, session isolation and termination cleanup are implemented. It uses socket-bound ephemeral identities and `secrets.choice`, with no real prize, payment or personal-data form. Draw errors do not close the media session.

## Changed files

| Files | Purpose |
| --- | --- |
| `frontend/src/features/virtual-journey/manifest.ts` | Reusable manifest interfaces and runtime import validator |
| `frontend/src/features/virtual-journey/useVirtualJourney.ts` | Product/media-scoped manifest, async selection and generation guards |
| `frontend/src/features/virtual-journey/JourneyControls.tsx` | Explicit import, localized scene controls, PiP, return and broadcast preview |
| `frontend/src/media/JourneyCompositor.ts` | Persistent native Canvas video composition and cleanup |
| `frontend/src/features/prize-draw/PrizeDrawControls.tsx` | Reusable seller/viewer simulated-draw panel |
| `frontend/src/media/Session.ts`, `useMedia.ts` | Minimal outgoing-video, scene lifecycle and draw state/actions integration |
| `frontend/src/media/Video.tsx` | Distinct preview test IDs and guard against stale playback-promise warnings |
| `frontend/src/modules/Studio.tsx`, `Live.tsx` | Panel imports and mounting only |
| `backend/app/modules/live/sessions.py` | Authoritative bounded draw state, role checks, random pool, updates and cleanup |
| `backend/app/schemas.py` | Draw contract and signaling payload requirements |
| `contracts/schema.json`, `contracts/types.ts` | Regenerated shared contracts |
| `backend/tests/test_prize_draw.py` | Protocol/role/scope/participant/departure/result/cleanup tests |
| `frontend/tests/virtual-journey.spec.ts` | Native remote pixels/audio/tracks/offers/subtitles/draw/manifest/cleanup acceptance |
| `frontend/tests/fixtures/synthetic-{product,origin,process,culture}.png` | Distinct generated CC0 raster test fixtures; never normal data |
| `README.md`, `docs/virtual-journey.md`, this report | Entry point, import schema/interfaces and handoff/verification |

Database schema, models/providers, speech modules, localization arithmetic, Catalog, Intelligence, Copilot, App/navigation/global styles and dependency manifests/lockfiles are unchanged.

## Reproduction environment and exact commands

The worktree reuses installed dependencies through local copies (not committed) and existing offline weights through ignored `.models/` links. No normal database or research import was used. Chrome tests own temporary SQLite/rate paths. Generated speech is the accepted `/private/tmp/borderless-test-speech.wav`; ordinary non-speech TASK-007 tests can use Chrome's fake audio without this file.

For this machine, prepend the standard Node runtime to PATH:

```sh
export PATH=/Users/achilles/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH
export pnpm_config_verify_deps_before_run=false
export UV_CACHE_DIR=/private/tmp/task007-uv-cache
export UV_OFFLINE=1 HF_HUB_OFFLINE=1
export BC_SPEECH_MODELS_DIR='/Users/achilles/Documents/ChatGPT/Borderless Commerce/.models'
export BC_COMMERCE_MODELS_DIR='/Users/achilles/Documents/ChatGPT/Borderless Commerce/.models'
COMMERCE_INFERENCE=1 SPEECH_INFERENCE=1 backend/.venv/bin/python -m pytest backend/tests -q -s
backend/.venv/bin/ruff check backend scripts
backend/.venv/bin/ruff format --check backend scripts
backend/.venv/bin/python scripts/export_contracts.py --check
pnpm --dir frontend contracts:check
pnpm --dir frontend build
COMMERCE_REAL=1 SPEECH_REAL=1 PLAYWRIGHT_CHANNEL=chrome pnpm --dir frontend test --output ../artifacts/task007/browser-verified
COMMERCE_REAL=1 SPEECH_REAL=1 COMMERCE_FAILURE=1 PLAYWRIGHT_CHANNEL=chrome pnpm --dir frontend test --grep 'unavailable commerce provider' --output ../artifacts/task007/missing-commerce
COMMERCE_REAL=1 SPEECH_REAL=1 SPEECH_FAILURE=1 PLAYWRIGHT_CHANNEL=chrome pnpm --dir frontend test --grep 'unavailable real provider' --output ../artifacts/task007/missing-speech
```

The backend suite uses the installed environment directly rather than resynchronizing dependencies. The disabled pnpm pre-run dependency reinstall check avoids rewriting the reused dependency tree. This is not a fresh-machine install claim. The app-embedded Node initially rejected native Rollup loading (different Team IDs); using the installed standard Node resolved it. Restricted local port binding required approved execution of browser tests. Two initial full-suite attempts refused occupied ports; no unrelated processes were killed. An initial worktree genuine backend run lacked speech-model links; after connecting the installed weights, the full suite passed. A focused test caught asynchronous checkbox feedback; optimistic control state fixed it. Screenshot inspection caught stale playback rejection feedback; the video effect now ignores obsolete promises.

## Verification results

| Check | Final result |
| --- | --- |
| Full backend suite, genuine speech and commerce enabled | **115 passed**, 15.71 s |
| Full accepted Chrome suite plus TASK-007, genuine speech/commerce enabled | **19 passed, 3 expected skips**, 2.2 min |
| Missing commerce provider configuration | **1 passed**, 9.5 s |
| Missing speech provider configuration | **1 passed**, 3.9 s |
| Ruff check and format check | Passed; 47 files already formatted |
| Python contract export check and frontend contracts check | Passed |
| TypeScript and Vite production build | Passed; 59 modules, Vite 527 ms |
| `git diff --check` | Passed |

The final full suite completed after the preview correction and distinct-scene pixel checks. Final screenshot inspection confirms Studio PiP playback without the stale play warning. No skipped check is described as passed.

The new browser scenario imports only synthetic products into the temporary test database. It rejects a different-product manifest, then imports four distinct local test images and checks decoded remote pixels after each selection. It tests the PiP region, original microphone sender identity, unchanged receiver track IDs, a single offer, advancing audio bytes/energy, genuine Chinese subtitles during the scene, return to camera, product change removing options/imagery, actual opt-in draw/result and end releasing all original/captured tracks and PCs. Manifest checks separately reject remote/traversal paths, duplicate IDs, missing/unverified evidence and synthetic leakage into a normal product.

The accepted full suite also verifies two independent receive-only viewers, genuine English and Chinese STT/translation, product switching, speech mute/recovery, commerce analysis/chat/Copilot/localization/purchase, device errors/removal, seller socket loss, route cleanup and bounded reconnects. The three full-browser skips are the opt-in physical-hardware probe and the two alternate missing-provider configurations; those provider cases run separately below. Synthetic media is transported by native PCs and WebSockets; inference is genuine installed offline inference rather than a protocol mock.

Final TASK-007 native-media observation (synthetic video/generated speech):

| Observation | Before → after |
| --- | --- |
| Viewer peer connections | 1 → 1 |
| Receiver audio/video track IDs | Identical, both live |
| Video decoded frames | 12 → 243 |
| Audio RTP bytes | 3,291 → 43,135 |
| Audio accumulated energy | 0.3463 → 2.5939 |
| Viewer capture acquisitions | 0 |
| Seller offer count / microphone sender | 1 / exact original capture track |
| Genuine Chinese subtitle observations | 1 before PiP → 2 during PiP |
| Observed receiver resolution | 320×180 → 640×360 |

Scene selection asserts distinct remote decoded RGB values for all four scene kinds. The top-right presenter region is independently checked against the cultural background. Audio continuity is measured through RTP/energy and original track identity; it is not a claim that physical sound was audited for sub-frame glitches. End asserts original tracks and Canvas capture tracks ended, PCs closed and both draw panels cleared.

## Screenshots and evidence

Final retained evidence is local and ignored, consistent with earlier task reports:

- [Studio synthetic PiP broadcast preview](../artifacts/task007/browser-verified/virtual-journey-virtual-jo-bd9ad-w-product-reset-and-cleanup/studio-synthetic-pip.png)
- [Actual remote cultural test scene with PiP and Chinese subtitles](../artifacts/task007/browser-verified/virtual-journey-virtual-jo-bd9ad-w-product-reset-and-cleanup/remote-synthetic-scene.png)
- [Simulated draw result received by actual opted-in viewer](../artifacts/task007/browser-verified/virtual-journey-virtual-jo-bd9ad-w-product-reset-and-cleanup/remote-simulated-draw-result.png)
- [Native media metrics](../artifacts/task007/browser-verified/virtual-journey-virtual-jo-bd9ad-w-product-reset-and-cleanup/journey-metrics.json)

Logs: `artifacts/task007/backend-regression-final.log`, `browser-verified.log`, `missing-commerce.log`, `missing-speech.log`, `build.log`. Reproducible test source and synthetic raster fixtures are committed; logs, screenshots, databases, generated speech and installed model/dependency artifacts are not. Screenshot text about a cotton shirt/$20 comes from the accepted synthetic speech fixture and is not product research or a verified product claim.

## TASK-009 / TASK-010 handoff and blockers

See [Virtual Journey interfaces and imports](virtual-journey.md) for the complete schema, local media placement and component/API contract. TASK-009 may move/restyle the isolated panels; retain one session controller per route, use authoritative product ID, keep preview muted and preserve evidence/synthetic labels. TASK-010 may integrate reviewed per-product manifests through the validator/hook without changing media ownership or constructing peers. Draw rendering consumes `MediaState.draw`/`drawError` and calls `MediaSession.draw(action)`; no UI-owned participant list should replace server authority.

No unresolved implementation blocker is known within the local Chrome/synthetic-media acceptance scope. Reviewed real product scenes, licensing and cultural content remain DATA-001 inputs. Physical devices, venue/noisy microphone, organizer equipment, other browsers and LAN/NAT/internet are unverified. Canvas adds CPU work at fixed 1280×720/20 FPS; receiver resolution adapts through WebRTC and background-tab throttling/performance is not certified. Imported manifests are intentionally transient and raster-only; there is no persistent content-management service, recording, real prize or production authentication. No claim of TASK-009 completion, genuine cultural research or physical-media acceptance is made.
