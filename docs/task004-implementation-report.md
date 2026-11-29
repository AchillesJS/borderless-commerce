# TASK-004 implementation report

Completed November 30, 2026 (Asia/Shanghai), on accepted TASK-003 commit `7cac3ca`. Initial Git status was clean. Read README, architecture/risks, product data, media/signaling and TASK-003 report; inspected microphone ownership, registry, origin validation and canonical contracts before changes. No private-project code, external inference API, credentials, public hosting or remote publication was introduced. TASK-005 has not been started.

## Delivered implementation

- Real local **Whisper tiny.en recognition** and **Marian OPUS English→Simplified Chinese translation**, plus original English passthrough. One CPU CTranslate2 runtime, optional backend `speech` dependencies, pinned/checksummed explicit model setup and offline runtime. No mocked provider exists in production configuration.
- A dedicated AudioWorklet adapter consumes the original seller microphone track, without a second getUserMedia call or mutation/stop of Studio-owned tracks. Mono 16 kHz PCM, timestamped 200 ms packets, monotonic sequence, bounded ACK/pending buffers and separate binary `/api/speech/audio` transport.
- Seller-only private capability binds ingestion to the actual live seller peer and generation. Viewer/unknown/ended/stale/duplicate bindings are rejected; existing origin checks remain. Packet format, byte count, sequence, timestamps, clock origin and bounded sizes are validated.
- Configurable bounded activity/silence segmentation, pre-roll, maximum-duration context overlap and clean-onset handling. This is finalized **segmented inference**, not token-level streaming. One off-event-loop executor, four queued segments globally, one outstanding per session, bounded decoding and recent translation cache (32 entries/session).
- Session-aware typed transcripts/translations/status/clear events; recognition and completion timestamps remain separate from capture times. Unique target languages share results. Viewer language/revision/generation/order checks reject stale output. English and Chinese selection, independent subtitle enable/disable and reconnect preference restoration do not recreate media PCs.
- Studio explicitly activates AI, selects the supported English source, reports readiness/targets/queue/errors, previews actual recognized speech and measured latency. Viewers render localized safe text below the original remote video. No default/example transcript is shown during initialization.
- Mute/disable/audio disconnect/end invalidates generations, discards partial/queued audio, clears caches/subtitles, closes adapter sockets/contexts and suppresses late native results. ASR/translation/overload errors leave WebRTC and product selection operational. No raw microphone recordings or transcripts are written to SQLite/disk by the application.
- Canonical Pydantic→JSON Schema→TypeScript extended and synchronized. SQLite remains v2; original catalog/evidence/imports and WebRTC topology remain. Original dependencies retain their prior versions; only necessary optional speech packages and backend lock entries were added. Frontend manifests/lockfile are unchanged.

Main changes: `backend/app/modules/speech/{providers,segmentation,pipeline,router}.py`, small registry/lifecycle/config/contract extensions; `frontend/src/media/{SpeechAudio.ts,pcm-worklet.js}` and bounded speech state in MediaSession; Studio/Live controls; new protocol/genuine-inference/browser tests; `scripts/setup_speech_models.py`, `scripts/generate_test_speech.py`; updated env/ignore/contracts/README/architecture/risks and [speech guide](speech-translation.md).

## Model feasibility and licenses

Only one recognition engine and one translation engine were installed/tested. Faster-whisper/CTranslate2/SentencePiece ARM64 wheels installed successfully under Python 3.12.14; no PyTorch, MLX or separate whisper.cpp build was needed. MLX/whisper.cpp remain unmeasured alternatives. NLLB was not selected because its primary card identifies CC BY-NC 4.0/research scope, a poor default for commercial use. No claimed benchmark comparison with uninstalled candidates.

Whisper revision: `0d3d19a32d3338f10357c0889762bd8d64bbdeba` (Systran conversion of OpenAI tiny.en, MIT card). Marian original archive: `eng-zho/opus-2020-07-17.zip`, SHA256 `ab90e5583fa3ec46d8c5c50f106cbd65221978cd052c7e2059981439325ae24b`. It was converted to CTranslate2 int8 with the official Marian converter. **The actual original archive contains CC BY 4.0**, whereas its Hugging Face card lists Apache 2.0. The guide records this discrepancy, attribution/source/modification notice; setup preserves its LICENSE/README alongside weights. No model weights are committed or redistributed in Git. See [model selection/setup/license details](speech-translation.md).

## Exact verification commands and observed results

Environment: macOS ARM64, Python 3.12.14, standard Node 24.22.3, pnpm 11.25.0, installed Chrome. Existing desktop-specific settings:

```sh
export UV_CACHE_DIR=/private/tmp/borderless-uv-cache
export PATH=/Users/achilles/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH
```

Baseline before implementation: `uv run --project backend pytest backend/tests -q` → **53 passed in 0.73 s**; frontend contracts/build and `PLAYWRIGHT_CHANNEL=chrome pnpm test` → **14 passed, 1 skipped in 24.9 s**. The skipped probe remains the opt-in physical device check.

All following commands were actually run, from the repository root unless marked frontend:

| Command | Observed result |
| --- | --- |
| `uv sync --project backend --extra speech --frozen --offline` | Passed, 47 installed packages checked using populated cache. |
| `HF_HUB_OFFLINE=1 uv run --project backend --extra speech python scripts/setup_speech_models.py` | Passed from the downloaded pinned archive/model cache; manifest recorded 0.680 s cached setup/validation. Original model download also verified separately below. |
| `uv run --project backend --extra speech python scripts/generate_test_speech.py --output /private/tmp/borderless-test-speech.wav` | Passed; explicitly generated English test speech, 16 kHz mono PCM16, 6.25025 s including 1.2 s appended silence. Uses installed system voice/ffmpeg only as test preparation. |
| `uv run --project backend --frozen --offline pytest backend/tests -q` | **73 passed, 1 genuine-inference test skipped in 0.76 s**. Protocol tests use explicitly labeled deterministic fake providers, not model acceptance evidence. |
| `HF_HUB_OFFLINE=1 SPEECH_INFERENCE=1 uv run --project backend --extra speech pytest backend/tests -q` | **74 passed in 1.33 s**, including all 53 accepted backend tests, 20 new protocol/segmentation/cancellation cases and 1 genuine inference case. |
| `HF_HUB_OFFLINE=1 SPEECH_INFERENCE=1 uv run --project backend --extra speech pytest backend/tests/test_genuine_inference.py -q -s` | **1 passed in 0.53 s** in the independent focused model probe; actual text/translation/memory recorded. |
| `uv run --project backend --extra speech ruff check backend scripts` | Passed. |
| `uv run --project backend --extra speech ruff format --check backend scripts` | Passed; 30 files formatted. |
| `uv run --project backend --extra speech python scripts/export_contracts.py --check` | Passed; canonical JSON synchronized. |
| Frontend: `pnpm contracts:check` | Passed; generated TypeScript synchronized. |
| Frontend: `pnpm build` | Passed; TypeScript/Vite, 49 modules, final JavaScript 303.75 kB / 96.66 kB gzip; observed final build 354 ms. |
| Frontend: `SPEECH_REAL=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test` | **15 passed, 2 skipped (1.1 minutes)**. Includes all 14 accepted browser/media tests and genuine two-viewer speech integration. Skips: physical-device opt-in and separately gated provider-unavailable scenario. |
| Frontend: `SPEECH_REAL=1 UV_OFFLINE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test --grep 'genuine local speech'` | **1 passed in 40.6 s**, with explicit native AudioContext/socket closure checks on mute/end and no microphone recapture. Dependency/model offline settings were both active. The final DOM-observed repeat passed in **34.6 s**, checking Chinese/English rendered text and preserving the same cleanup assertions. |
| Frontend: `SPEECH_REAL=1 SPEECH_FAILURE=1 UV_OFFLINE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test --grep 'unavailable real provider'` | **1 passed in 3.8 s**; actual missing-weight error, continued native media, and a real synthetic catalog product selection synchronized to the viewer. |
| `git diff --exit-code -- frontend/pnpm-lock.yaml frontend/package.json backend/app/database.py` | Passed; frontend dependency files and SQLite implementation unchanged. Common dependency versions compared against accepted `backend/uv.lock`: **no existing version changed**; necessary optional speech nodes added. |
| Frontend: `SPEECH_REAL=1 UV_OFFLINE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test --grep-invert 'genuine local speech\|unavailable real provider'` | **14 passed, 1 physical-device probe skipped in 25.0 s**, against the final source. |
| `git diff --check` | Passed. |
| `git remote -v` | Empty; no push or publication. |

Browser tests start real backend/frontend processes on the accepted loopback ports with fresh temporary SQLite databases. No normal app database was seeded/replaced. Setup and test model/voice operations required granted local execution/network/system-service access. The initial voice generation in a restricted execution context produced an empty WAV; it was detected and regenerated with system speech access before any inference acceptance. One initial guessed model URL returned 404; the exact official card URL succeeded and was pinned/checksummed. No unresolved automatic approval rejection remains.

Additional setup verification invoked `scripts/setup_speech_models.py --directory <fresh temporary directory>` offline with copied pinned input caches and no existing converted output. A fresh conversion completed, retained its license, and matched model SHA256 `b4fedbc97c2006f6d8fc089e58a2eb7385cb66b16a5dbbf136e23e6490fcfb80`; complete driver duration **1.280 s** (script-reported setup 0.945 s). The temporary verification directory was removed; [local setup-check metrics](../artifacts/task004/setup-check.json) remain ignored.

Frontend frozen/offline installation (`pnpm install --frozen-lockfile --offline --store-dir /private/tmp/borderless-pnpm-store`) also passed without dependency/lock changes.

## Actual inference, quality and performance

Test fixture: original generated English speech, **“Welcome to our store. This shirt is made of cotton. The price is twenty dollars.”** This is synthetic automated-test input, not genuine product information or research. No 440 Hz sine wave was used as ASR evidence.

Independent direct model probe recognized **“Welcome to our store. This shirt is made of cotton. The price is $20.”** and produced **“欢迎来到我们的店 这衬衫是棉制的 价钱是20美元”**. Assertions check cotton/Chinese cotton wording and numeric/dollar preservation. This demonstrates genuine inference on this fixture; it is not professional translation evaluation or a broad word-error/translation-quality benchmark.

| Actual observation | Result |
| --- | --- |
| Whisper model download | 3.99 s observed for the selected four pinned files; no credential required. |
| Official Marian archive download | **31.156 s**, **288,947,487 bytes**, SHA256 verified; cached setup/validation 0.680 s. |
| Runtime weight files | **163,740,089 bytes** combined; about 744 MiB working model/cache directory during setup. |
| Model loading / warmup in latest integrated run | **225.6 / 127.1 ms**, once per process. |
| Finalized capture segment duration | About **1.8–5.2 s** of capture; PCM includes silence context. |
| Recognition duration during integration | **111.3–137.8 ms** across five finalized source segments. |
| Chinese translation duration | **77.6–82.4 ms**; English passthrough approximately zero processing time. |
| Capture-end→viewer DOM text latency | **734.7 ms median**, **820.7 ms worst**, **9 actual viewer text observations** (DOM text match, not just socket receipt). |
| Observed queue depth | Peak **1** in this run; configured global cap four, separately tested with mock overload. |
| Native WebRTC during inference/language switch | Video frames **368→485** and **363→480**; audio bytes **64559→84508** and **63661→83620**. One unchanged PC per viewer; zero viewer microphone calls. |
| Memory (independent focused process) | Peak RSS **515,883,008 bytes** (about 492 MiB), includes Python/test/runtime overhead; not full-system/browser memory. |
| Continuous integrated check | Five finalized source segments across repeated generated speech, two simultaneous media viewers, language change, mute/unmute and termination; DOM-observed test **34.6 s**, additional cleanup-focused test **40.6 s**. |

The controlled fixture met the requested typical <3 s and MVP <5 s capture-end-to-display targets. These are observed results, not assumed guarantees. Capture end is the last energy-detected voiced block end, so the 600 ms silence hangover is included. Latency is recorded when the expected text is present in the viewer DOM, not at the earlier socket receipt callback; it does not measure the GPU scanout instant. Block timestamps have 200 ms granularity, use one host clock, and are not word alignment or a calibrated network/hardware latency benchmark. Initial model setup/readiness wait is reported separately.

Actual browser evidence: one seller getUserMedia acquisition, zero viewer acquisitions; remote PCs and inbound video/audio counters are native, not mocked. Both Chinese and English viewers receive appropriate final text. One viewer changes Chinese→English without PC replacement; mute clears/suppresses output and closes adapter contexts; unmute starts a fresh generation; End stops tracks/contexts/sockets and no late subtitle appears. Readiness, queue and processing metrics were collected from real typed events. The provider-unavailable run is an actual missing-model configuration, not a fabricated translation fallback.

An early pre-refinement integration probe enabled capture mid-sentence and misrecognized an incomplete first utterance. The current segmenter discards a cut initial onset until quiet; subsequent genuine runs produced the expected full cotton/price sentence. Accents/noise/background tones/forced boundaries can still cause recognition/translation errors and must not be marketed as verified facts.

## Protocol tests versus real inference

Deterministic fake providers exist only in `backend/tests/test_speech.py`, injected directly into test instances. They verify metadata/PCM/size/sequence validation, seller capability and viewer rejection, duplicate binding, cross-session isolation, ordering, per-target deduplication, preferences/disable, queue bound, mute/termination, late native-result suppression and provider initialization/recognition/translation errors. They are not used by the app as fallback and are not cited as speech-recognition proof.

Real inference is the separate opt-in model test plus native browser integration using the local installed models and clearly generated speech. The accepted original media test still uses its sine-wave input only for transport regression. Physical input was not retested or claimed accepted; the prior macOS permission denial remains pending.

## Acceptance status

| Criterion | Status/evidence |
| --- | --- |
| 1–2 Prior regression / architecture | Passed: all 53 backend and 14 accepted browser tests; original WebRTC topology and SQLite v2 retained. |
| 3–5 Audio integration, real English ASR and Chinese translation | Passed with original seller track and genuine local models on generated intelligible speech. |
| 6–8 Independent localized subtitles, continuing media and language changes | Passed in independent contexts; English/Chinese events and media counters/PC identity checked. |
| 9 Seller-only ingestion | Passed: private capability/live peer/generation validation; viewer, stale/unknown session and duplicate binding rejection. |
| 10 Mute/termination | Passed: generation invalidation, partial/queued cancellation, late-result suppression, native context/socket/track cleanup. |
| 11 Graceful failure | Passed: actual unavailable-model browser case plus deterministic runtime-failure tests; media and product synchronization remain usable. |
| 12–13 Separate real/mock reporting and latency | Reported separately above; actual timing/queue/memory observations saved. |
| 14–15 Contracts/docs and no fabricated AI | Regenerated/checked; no mock production provider, sample transcript substitution or external audio inference. |

P0 is implemented and verified within the controlled local fixture scope. P1 dynamic English/Chinese viewer choice is included; Russian, Chinese source speech and partial transcripts are deferred. Physical microphone acceptance is separately pending. No TASK-005 work was started.

## Known limitations and decisions

- RMS gating is simple activity detection, not learned speech/noise classification. Forced-duration overlap can repeat a boundary word; short clauses can be separate segments. Pause after ready/unmute; an incomplete onset is discarded. Whisper tiny.en and Marian may mistranscribe/mistranslate unfamiliar terms, accents or noisy speech.
- Numerical/currency/name guards are conservative and may reject a valid rendering; they do not certify every fact. Speech/translation is not product evidence, customs advice, cultural adaptation or marketing copy. Original recognized text is retained; no invented fallback is produced.
- One inference executor/queue is shared; overload is explicit, bounded and potentially lossy. Only one active seller with two viewers was measured for genuine inference, not 16 concurrent AI streams. Recent translations are bounded to 32 entries/session; new/language-changed viewers wait for new speech rather than replaying stale history.
- A native CTranslate2 call already running cannot be safely forcibly interrupted. It may finish locally after mute/end, but checks suppress all output, queues/caches are cleared and no raw recording is saved. Global models remain loaded until app shutdown; install/fix model paths then restart to recover from initialization failure.
- The integrated speech/media runs were approximately 34–40 seconds. TASK-003's optional 600-second media soak was not repeated as an AI benchmark; all accepted default media regressions were run. No generalized performance, full-system RAM/thermal profiling or venue-noise certification is claimed.
- Physical camera/microphone, organizer equipment, LAN/NAT/internet operation remain unverified; same-machine Chrome/secure loopback is the tested target. No public deployment/authentication, paid API, speech upload service, TTS, dubbing, STT partials, Russian, Chinese source recognition or currency conversion.
- The Marian archive/card license discrepancy is preserved and documented; no legal or competition approval is asserted. Chinese subtitles do not establish Chinese commercial presentation/defense, independent creation compliance or organizer acceptance of AI/AI-assisted development.

## Local artifacts and repository handling

- [Chinese viewer screenshot](../artifacts/task004/speech-viewer-chinese.png), [Studio screenshot](../artifacts/task004/speech-studio.png) and [viewer screenshot after language change](../artifacts/task004/speech-viewer.png): generated test speech/video, not real product/hardware acceptance.
- [Genuine browser metrics](../artifacts/task004/genuine-browser-metrics.json), [summary](../artifacts/task004/summary.json), [independent direct inference metrics](../artifacts/task004/direct-inference.json). Generated artifacts are local and ignored; tests recreate them.
- Full browser logs: `/private/tmp/borderless-task004-final-all-browser.log`, `/private/tmp/borderless-task004-cleanup-browser.log`, `/private/tmp/borderless-task004-dom-browser.log`, `/private/tmp/borderless-task004-final-failure-browser.log`; download timing at `/private/tmp/borderless-task004-download-timing.txt`.
- Models, archives, audio fixtures, caches, `.env`, identity-document/key paths, SQLite and generated outputs are excluded from Git. No actual microphone recordings or contestant identity documents were added.

The requested local commit is `feat: implement multilingual speech recognition and live translation`. Its identifier is available in `git log -1 --oneline`. Nothing is pushed; verification servers are stopped before delivery.
