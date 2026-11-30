# TASK-006/008 implementation report

Verified **2026-11-30, Asia/Shanghai**, from clean accepted baseline `260de96`. Earlier accepted commits `17b99f9`, `6d467a1`, `7cac3ca`, `022275e` were preserved. This report accompanies the requested local implementation commit. No remote publication/push or TASK-007/009 work occurred.

## Delivered implementation

A shared `app/intelligence/` engine now supports functional `/intelligence`, `/copilot`, compact Studio assistance and private seller/viewer bilingual text chat. Genuine local Qwen2.5-7B MLX inference analyzes Chinese/English reviews, classifies questions and translates text in both English/Simplified Chinese directions. Existing Whisper and Marian spoken subtitles/native audiovisual transport are preserved.

Review results retain original sources, exact supporting excerpts/IDs, sample size, provider/version/time and dataset fingerprint. Sentiment/aspect distributions, support counts/proportions and topic-specific talking-point selection are deterministic server functions of validated individual results. No model-provided count/percentage is accepted. Reports are bounded memory caches and become stale on changed review collections; no SQLite migration or duplicate product database. Normal stores remain empty without explicit imports.

Copilot combines current catalog detail, verified evidence, entered cultural/compliance context, current review insights and untrusted customer question/context. It uses genuine question interpretation for ordinary requests, conservative lexical evidence retrieval and verbatim factual draft assembly. Unsupported questions yield explicit uncertainty; sensitive claims use a clearly labeled safety policy rather than being represented as model inference. Seller review/copy/send are separate actions; no generated answer is automatically transmitted.

Chat preserves original text/timestamps, delivers before inference, translates separately and routes privately only between seller and corresponding viewer. Server-bound roles/session identities, reply references, bounded history/rate/lifetime/inference limits, cancellation and late-result suppression are enforced. Actual incoming question classifications produce bounded live topics/counts, never fabricated reactions or sales. Live/private text bypass reusable preparation caches and is cleared with the session.

Detailed semantics, API, setup/licenses, limits and storage decisions: [commerce-intelligence.md](commerce-intelligence.md). README, architecture, risks, media/signaling and speech boundaries are updated. Canonical Pydantic → JSON Schema → TypeScript stays synchronized.

## Selection and actual feasibility

Host: **macOS 26.5.2, ARM64, 24 GiB memory**, Python **3.12.14**, standard Node **24.22.3**, pnpm **11.25.0**, Google Chrome **158.0.8127.37**. Actual optional wheels: MLX **0.32.5**, MLX LM **0.32.2**, Transformers **5.24.1**. The optional macOS ARM64 intelligence extra added the necessary runtime packages; accepted existing dependency versions and frontend lockfile stayed unchanged.

The 1.5B Qwen 4-bit model was genuinely tested first. It translated a short Chinese question but missed review aspects and produced a placeholder excerpt on a richer review. Strict validation rejected it; it was not selected or installed as a production fallback. The selected 7B variant passed the actual Chinese/English structured-review and grounded-assistance probes. No every-candidate installation, model training or external inference service.

Primary license/runtime references: [official Qwen 7B card](https://huggingface.co/Qwen/Qwen2.5-7B-Instruct), [MLX conversion card](https://huggingface.co/mlx-community/Qwen2.5-7B-Instruct-4bit), [MLX LM](https://github.com/ml-explore/mlx-lm), [MLX installation](https://ml-explore.github.io/mlx/build/html/install.html). Upstream and selected conversion identify **Apache 2.0**. Setup retains the upstream LICENSE, model card, per-file hashes and pinned conversion revision `c26a38f6a37d0a51b4e9a1eb3026530fa35d9fed`. No weights/licenses are silently assumed to establish contest approval or dataset clearance. Existing Marian CC BY 4.0 attribution remains intact in the speech guide.

The initial selected-model download/pre-hash setup measurement was **99.47 s** (the original timer preceded file hashing). The final setup script times through streamed hash completion. Downloaded model/tokenizer/config/license files totaled **4,295,899,685 bytes**, with weights **4,284,346,255 bytes**. Setup was explicit and networked; runtime/tests used local weights offline. A cached setup rerun also passed with `HF_HUB_OFFLINE=1 UV_OFFLINE=1`, matching the original file hashes; full cached verification took **1.46 s**. Hashing streams the multi-gigabyte files without a single large Python bytes allocation. The rejected smaller feasibility cache remains ignored locally and is not part of the reproducible selected-model setup.

The accepted Marian implementation was actually assessed for short forward chat. Its translation of the isolated pour-over fragment used irrigation terminology. Qwen was selected for **both chat directions**, avoiding a second inference stack and keeping the accepted Marian **spoken subtitle** provider unchanged. Initial Qwen probes sometimes retained an ordinary English brewing word; bounded semantic retry now rejects such mixed-language output instead of displaying it as translated. Translation quality remains limited, not professionally certified.

Implementation verification also exposed and fixed fenced JSON early-stop handling, explicit neutral finding taxonomy, stale UI-response guards, private cache retention and cancelled-Future WorkItem accumulation. Regression tests preserve these boundaries; validation was not weakened to consume invented source excerpts or counts.

## Exact verification commands and observed results

Commands ran from the repository root unless noted. Desktop tooling used:

```sh
export PATH=/Users/achilles/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH
export UV_CACHE_DIR=/private/tmp/borderless-uv-cache
```

| Command | Actual result |
| --- | --- |
| `git status --short`; `git log -1 --oneline` (baseline) | Clean; `260de96 feat: implement viewer localization and simulated commerce interactions` |
| `HF_HUB_OFFLINE=1 SPEECH_INFERENCE=1 uv run --project backend --extra speech pytest backend/tests -q` (baseline) | **94 passed**, 1.61 s |
| `cd frontend`; `SPEECH_REAL=1 UV_OFFLINE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test` (baseline) | **16 passed, 2 skipped**, 1.2 min |
| `uv sync --project backend --extra speech --extra intelligence --frozen --offline` | Passed; checked 60 installed packages |
| `pnpm --dir frontend install --offline --frozen-lockfile` | Passed, already up to date, 173 ms |
| `uv run --project backend --extra speech --extra intelligence ruff check backend scripts` | Passed |
| `uv run --project backend --extra speech --extra intelligence ruff format --check backend scripts` | Passed |
| `uv run --project backend --extra speech --extra intelligence python scripts/export_contracts.py --check` | Passed |
| `pnpm --dir frontend contracts:check`; `pnpm --dir frontend build` | Passed; TypeScript/Vite build, 54 transformed modules |
| `COMMERCE_INFERENCE=1 SPEECH_INFERENCE=1 HF_HUB_OFFLINE=1 UV_OFFLINE=1 uv run --project backend --extra speech --extra intelligence pytest backend/tests -q -s` | **113 passed**, 11.05 s, including genuine commerce and accepted genuine speech inference |
| `cd frontend`; `COMMERCE_REAL=1 SPEECH_REAL=1 UV_OFFLINE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test` | **17 passed, 3 skipped**, 1.9 min, including all accepted Chrome regressions and the genuine commerce integration |
| `COMMERCE_REAL=1 COMMERCE_FAILURE=1 SPEECH_REAL=1 UV_OFFLINE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm --dir frontend test --grep 'unavailable commerce provider'` | **1 passed**, 9.5 s; actually missing commerce model, original chat/media/real speech preserved |
| `COMMERCE_REAL=1 SPEECH_REAL=1 SPEECH_FAILURE=1 UV_OFFLINE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm --dir frontend test --grep 'unavailable real provider'` | **1 passed**, 3.8 s; accepted missing-speech-model behavior preserved |
| `git diff --exit-code -- backend/app/database.py backend/app/modules/speech backend/app/localization frontend/src/modules/Catalog.tsx frontend/pnpm-lock.yaml frontend/package.json` | Passed; accepted implementations/lockfiles listed here unchanged |

Selected model setup command actually run: `HF_HUB_DISABLE_XET=1 uv run --project backend --extra speech --extra intelligence python scripts/setup_commerce_model.py`. It downloaded only public model files, not application data. Frozen installation verification reused installed caches; it is not a claim of fresh-machine dependency installation or untested platforms.

The three full-browser skips are the opt-in physical hardware probe and the two separate missing-provider configurations. Both provider configurations ran successfully as shown; physical camera/microphone acceptance remains pending after the earlier macOS denial. No physical probe or new ten-minute soak was run for this combined task.

## Tests and genuine versus mock evidence

Nineteen new backend cases include 18 deterministic domain/protocol/error tests and one separate genuine model acceptance case. Deterministic providers exist only under tests and are labeled mocks, never production fallbacks. Coverage includes unique support counts, exact excerpts/provenance, structured enums/extra-field rejection, fenced/partial JSON, empty input, fingerprints/caching/reanalysis/staleness, review length/dataset bounds without deleting originals or blocking independent verified-evidence suggestions, verified-only evidence and legacy/rejected exclusion, unknown sensitive claims, provider failures, bounded executor/cancelled-WorkItem behavior, private chat/reply/session identity, message bounds, cleanup and late translation suppression.

The genuine backend case uses four clearly synthetic Chinese review records, plus an explicitly generated English mixed review, not actual market/customer research. It independently verifies positive/negative recognition, original excerpts, price/question findings, deterministic counts, genuine Chinese→English and English→Chinese inference, relevant verified-source retrieval/current review insight use and explicit insufficient information for an adversarial unsupported health/certification request. Actual data never enters the normal database.

The genuine Chrome integration uses temporary SQLite/rate paths, synthetic product/evidence/reviews/rates, Chrome synthetic camera and the existing generated intelligible English speech WAV. Native PCs/WebSockets/stats are observed, not mocked. It proves actual analysis/source references; seller creation/two receive-only viewers; Chinese question→English translation; Copilot source ID and review references; no auto-send on generation or copy; explicit seller reply→Chinese translation; private routing; real video/audio and English/Chinese subtitles; live reanalysis concurrent with price change and simulated purchase; unsupported preparation question; End/history cleanup. Existing product switching, currency/subtitle independence, mute and media resource tests remain in the full regressions.

The test WAV discusses a fictional cotton shirt/$20 while the commerce fixture is synthetic coffee. This deliberately reuses the accepted speech regression input; it is not a real product presentation or verified product knowledge. Speech never updates the catalog or establishes Copilot facts.

## Actual performance and quality observations

Final genuine backend run:

| Observation | Actual |
| --- | --- |
| Four Chinese reviews, end-to-end workflow | **6.320 s** |
| Individual review processing, including first model initialization | **2,573.3 / 1,457.9 / 1,184.5 / 1,098.2 ms** |
| Model load | **402.6 ms**; first generation additionally includes lazy kernel initialization |
| Chinese question→English | **590.9 ms**, `This coffee is suitable for pour-over?` |
| English fragment→Chinese | **683.9 ms**, `适合使用纸滤杯进行手冲冲泡。` |
| Process peak RSS (macOS bytes, not whole-system consumption) | **4,605,001,728 bytes** (~4.29 GiB) |
| Sentiment counts for four Chinese reviews | positive **1**, neutral **2**, negative **1**, uncertain **0**; strict-majority overall is uncertain |

Actual English mixed-review inference extracted the packaging-damage and positive-taste excerpts with original source text. Chinese results included supported needs, questions and usage scenarios. Extraction is not exhaustive: model runs did not consistently label the explicitly stated gift-giving motivation, and topic/sentiment choices vary. Numerical aggregation is deterministic for validated results; model semantics are not guaranteed deterministic or complete. Exact excerpts establish traceability, not correctness of every interpretation.

Final integrated browser commerce scenario:

| Observation | Actual |
| --- | --- |
| Analyze click→complete UI, including polling/render overhead | **7,525 ms** |
| Send Chinese question→English text visible to seller | **813 ms** |
| Copilot request→source-grounded rendered suggestion | **1,822 ms** |
| HTTP health during concurrent live reanalysis | **3 ms** |
| Capture-end→subtitle in viewer DOM | **882.8 ms median, 1,017.8 ms worst**, four displayed samples across two viewers |
| Viewer 1 decoded frames / audio bytes before→after | **233→432 / 40,799→76,038** |
| Viewer 2 decoded frames / audio bytes before→after | **228→427 / 39,879→75,074** |
| Receiver PCs / tracks | **1→1 each**, identical receiver track IDs |
| Observed final resolution / FPS | **960×540 at 20 FPS** each viewer |
| Capture acquisitions | Seller **1**, viewers **0** |
| Observed speech queue / initialization | Maximum depth **1**, **1** initialization; no restart for commerce actions |

Earlier integrated observations were also within the same local target range: the first smoke run measured 7,561 ms analysis UI, 826 ms question translation, 818 ms Copilot, and 3 ms health; an intermediate full-suite scenario measured 8,539/826/1,322/3 ms respectively, with subtitle median/worst 884.9/1,015.4 ms. These small controlled runs do not isolate causal slowdown or establish venue/hardware benchmarks. Compared with accepted TASK-005 controlled subtitle 798/1,007 ms, the final combined sample remained about 0.9–1.0 s while running review/chat assistance, without media reconnect or model restart. Timing includes segmentation/silence and DOM observation, not physical sound/hardware scanout.

Machine translation is genuine but sometimes awkward; pour-over wording can differ (including paper-filter/cup wording), and a valid structured response can still misinterpret semantics. Conservative checks reject missing numbers/currency or ordinary untranslated words, but cannot certify meaning or professional quality. Original text and seller review remain mandatory. Existing spoken-translation safeguards can also reject an incomplete initial segment; no fabricated replacement is emitted.

## Screenshots and retained evidence

Final desktop screenshots were inspected and retained under ignored local artifacts:

- [Intelligence analysis with actual sample charts and source controls](../artifacts/task006-008/final-browser/commerce-intelligence-genu-13af9-wed-Copilot-with-live-media/intelligence-genuine-analysis.png)
- [Studio chat, verified evidence, current insights and explicitly reviewed reply](../artifacts/task006-008/final-browser/commerce-intelligence-genu-13af9-wed-Copilot-with-live-media/studio-copilot-reviewed-reply.png)
- [Viewer original/translated chat, live subtitles and localized price](../artifacts/task006-008/final-browser/commerce-intelligence-genu-13af9-wed-Copilot-with-live-media/viewer-bilingual-chat-subtitles-price.png)
- [Standalone Copilot with insufficient evidence](../artifacts/task006-008/final-browser/commerce-intelligence-genu-13af9-wed-Copilot-with-live-media/copilot-insufficient-evidence.png)

Metrics: `artifacts/task006-008/genuine-backend.json` and the final browser scenario's `commerce-integration-metrics.json`. Full exact stdout logs are retained as `artifacts/task006-008/borderless-task006-*.log`; ignored model setup manifest contains file hashes/licenses. Artifacts/weights/raw generated audio/databases are deliberately not committed; source tests reproduce them. These screenshots prove synthetic-media integration, not physical camera/microphone or organizer equipment acceptance.

## Acceptance and known limits

All combined-task acceptance items passed within the documented controlled local-test scope. Real research reviews are still to be supplied separately; none are invented in normal data. Functional Intelligence/Copilot/chat use the same engine, real inference is separate from mock protocol coverage, original media/subtitles/localization remain operational, and seller control/source distinctions are explicit.

Bounded memory analysis cache is intentionally not durable; SQLite remains v2. Up to 50 reviews/3,000 characters each, conservative lexical retrieval, withheld sensitive claims, 20 retained chat messages/200 lifetime IDs, fresh-peer chat reconnect semantics and possible model misses/translation errors are documented decisions. No embeddings/vector database, full audit history, distributed inference or speculative optimization. Current machine results do not establish performance on 8/16 GiB Macs, other OS/browsers, LAN/NAT/internet, noisy physical microphones or organizer devices.

Organizer-approved product range, physical hardware, team/language roles, AI-assisted-development/presentation acceptance, independent-creation compliance and Chinese commercial presentation/defense remain pending. No identity documents, real payment, fabricated business metrics, autonomous selling, Russian/Chinese-source speech expansion, full redesign or TASK-007/009 were introduced. No remote was published/pushed. Source/staged files and ignored local artifacts were reviewed before the requested local commit.
