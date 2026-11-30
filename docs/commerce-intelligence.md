# TASK-006/008 — shared Commerce Intelligence Engine

The Intelligence and Copilot routes and Studio chat share one local inference service in `backend/app/intelligence/`. Canonical catalog records remain in SQLite v2. Native WebRTC, Whisper/Marian spoken subtitles, exact currency localization and simulated purchases retain their accepted implementations. Live text chat is a separate workload from spoken-stream translation.

## Selected model, feasibility and license

Selected: **Qwen2.5-7B-Instruct, MLX community 4-bit conversion**, on macOS Apple Silicon. Python 3.12 installation and genuine Chinese/English inference were verified on this host. Primary sources: [official Qwen model card](https://huggingface.co/Qwen/Qwen2.5-7B-Instruct), [quantized model card](https://huggingface.co/mlx-community/Qwen2.5-7B-Instruct-4bit), [MLX LM API/setup](https://github.com/ml-explore/mlx-lm), [MLX installation](https://ml-explore.github.io/mlx/build/html/install.html).

The upstream and selected conversion identify **Apache 2.0**. Setup retains the upstream LICENSE, model card, revision and per-file SHA-256 manifest. Retain notices/attribution when copying weights. No model weights are redistributed in Git; model licensing does not establish competition approval, independent-creation eligibility or rights to arbitrary review content. MLX/MLX LM use MIT; preserve installed dependency notices as appropriate. Existing Whisper/Marian terms remain documented separately in [speech translation](speech-translation.md).

The 1.5B variant was actually tested first. It translated the short Chinese question but missed review aspects and produced a placeholder excerpt on a richer review; strict validation rejected it. It was not selected or retained as a fallback. The larger 7B model passed the selected review/evidence/translation probes. The host has 24 GiB memory; measured model size, loading/inference/RSS are recorded in the report. No claim is made for untested smaller-memory Macs.

The existing Marian implementation was tested for forward chat translation. Its fragment translation of the pour-over sentence used irrigation terminology. Qwen therefore handles **both text-chat directions** using the same initialized commerce model. The accepted Marian English→Chinese **spoken subtitle** provider and Whisper are unchanged. Reverse translation is genuine inference, not the existing English passthrough; no second reverse model download or external translation API is required.

Other runtimes/models were considered from primary documentation, not installed or benchmarked. A second general runtime or separate reverse Marian conversion was unnecessary once the shared Qwen solution passed actual probes. The optional MLX dependency is platform-scoped to macOS ARM64. Base catalog/media remain usable without it; unsupported platforms/missing weights give explicit unavailable errors, never mock output.

## Reproducible local setup

Use the repository's Python 3.12/uv and Node/pnpm workflow. From the root:

```sh
uv sync --project backend --extra speech --extra intelligence --frozen
# Existing spoken models, only if not already installed:
uv run --project backend --extra speech --extra intelligence python scripts/setup_speech_models.py
# Explicit commerce download; setup is the only commerce path that uses network:
uv run --project backend --extra speech --extra intelligence python scripts/setup_commerce_model.py
```

The selected quantized model is pinned to `mlx-community/Qwen2.5-7B-Instruct-4bit` revision **`c26a38f6a37d0a51b4e9a1eb3026530fa35d9fed`**. Setup downloads only its selected tokenizer/config/safetensors files (about 4.30 GB total), saves LICENSE and a SHA-256/setup-time manifest under ignored `.models/commerce-qwen/`, and sends no application data. The rejected feasibility model is not downloaded by this command. `--directory /absolute/path/to/models` changes placement; set `BC_COMMERCE_MODELS_DIR` to that absolute directory. Spoken models retain their separate accepted `BC_SPEECH_MODELS_DIR` setting.

After installation, start offline with **both extras** so uv keeps the installed dependencies:

```sh
HF_HUB_OFFLINE=1 uv run --project backend --extra speech --extra intelligence uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --ws-max-size 131072
# Another terminal:
cd frontend
pnpm dev
```

Camera/microphone secure-context/permission requirements, one worker and loopback restrictions remain. The commerce runtime loads only the configured absolute local model directory with remote code disabled; it never initiates weight downloads, calls external AI APIs or sends reviews/messages/product data externally. No paid service or credentials. Loading is lazy on explicit analysis/suggestion/chat action, once per process; first inference includes kernel initialization overhead. Readiness distinguishes installed weights from initialized model and reports bounded pending calls. A malformed model installation is an error to fix, not a reason to invent outputs.

## Review workflow and deterministic aggregation

1. Select an existing product on `/intelligence`. Reviews come from its canonical TASK-002 records, preserving original language/text/source/date/rating/synthetic classification.
2. Click **Analyze reviews** explicitly. A product-specific background workflow reports queued/running/progress/complete/error. Empty collections complete without model inference. Reanalysis is explicit.
3. Each review independently produces a validated sentiment and findings. Findings have a controlled kind/topic, qualitative interpretation and an **exact original-text excerpt**. Unknown enum values, extra fields and invented/paraphrased excerpts are rejected. A structured call permits one bounded retry; persistent failure marks analysis error rather than inventing labels or statistics. Generation stops after the first complete JSON object, including fenced JSON, and the complete object is validated.
4. Server aggregation groups kind/topic, counts unique supporting review IDs once per group, retains original excerpts and derives sample size/distribution/aspect counts deterministically. Proportions use integer basis points (`support × 10000 // sample_size`), displayed as percentages to two decimal places rounded down. No model-generated counts/percentages are accepted. Overall sentiment is a strict majority of individual model labels; ties/mixed samples remain uncertain.
5. Findings, needs, motivations, objections, questions and scenarios are model interpretations when supported, not guaranteed exhaustive extractions. Topic-specific sales recommendations are deterministic talking-point templates selected from supported findings, with the same review IDs/sample size and limitations. They do not establish product facts or market demand. Inspect the actual supporting records before acting.

The MVP accepts at most **50 reviews/product** for analysis, **3,000 characters/review**. Larger datasets are rejected explicitly without truncating/deleting originals or silently sampling them. Canonical review imports still retain their existing broader limits. The UI shows sample size prominently, actual sentiment meters/aspect table, positive/negative/neutral findings and expandable source reviews. Small synthetic/real samples are never labeled representative of the Chinese market.

Completed reports include product ID, review IDs/content fingerprint, timestamp, provider and analysis version. The process caches the latest workflow for up to **16 products**, evicting old terminal entries when needed; at most four analysis workflows run at once. This is a bounded memory cache, **not persisted analysis storage**. Restart clears it, leaving SQLite/catalog untouched. A changed review fingerprint returns `stale`; Copilot excludes stale results. A collection changed during inference is also marked stale. No new SQLite migration was needed. Reviews are never created from live chat or transcripts. If the review collection exceeds analysis limits, Copilot still retrieves verified evidence and explicitly reports unavailable review insights.

## Grounded Copilot and seller control

`/copilot` supports manual preparation; Studio reuses the same `CopilotPanel` and HTTP service for the selected customer question. It receives active product ID, original question/language, up to six relevant context messages, canonical detail/evidence/cultural/compliance records and current review insights. Chinese questions are genuinely translated into English; the model classifies ordinary questions/topics. Context is untrusted data for resolving references, never proof of product facts.

Factual retrieval is deliberately conservative lexical matching against **same-product verified ProductEvidence**, retaining exact statements and evidence IDs/source titles/references. Rejected/unverified evidence and historical `verified_facts` keys are never treated as verified facts. Culture/compliance are shown as entered context/records, not automatically promoted to verified claims. Product usage information without supporting verified evidence does not become a confirmed answer.

Factual drafts are **assembled verbatim from retrieved verified-source statements**, not freely generated factual claims. Review-derived observations/talking points are shown separately with supporting IDs. Retrieval can miss paraphrases or return only related evidence, so the result explicitly says `related_verified_evidence`, not a certified complete answer. Sellers must check scope, current product and source truth. Missing evidence yields an explicit insufficient-information draft. Health/certification/tariff/customs and similar sensitive factual requests use a labeled **safety_policy** that withholds affirmative answers and asks for manual verification; this is not represented as model inference or approval.

No generated draft is automatically sent. **Copy draft, do not send** only populates the editable seller reply field. The seller must separately press **Send message**. Product/question/language changes abort/ignore stale UI responses and clear affected drafts; questions tied to another product cannot receive an automatic suggestion. An oversized factual draft requires manual excerpt selection. Model failure is visible, with original chat/media preserved. Suggested answers, speech and review opinions never overwrite product facts, prices, origin, compliance or evidence verification status.

## Private multilingual chat and live question insights

`chat.send` and server `chat.update` extend canonical signaling. The registered socket supplies authoritative peer/session/role; forged identities, malformed language/text, ended sessions and invalid reply references are rejected. Viewers send new messages to the seller. Seller replies must explicitly reference a retained question from a connected viewer; the server binds the recipient from that record. Only that viewer and seller receive originals/translations/history, not other viewers or sessions. Reply product context retains the original question's product ID.

Original text/timestamp arrives **before inference**. The model produces a separate genuine English↔Simplified Chinese translation. Same-language communication is explicitly `unchanged`, not fake translation. Translation errors, lost numerical/currency tokens, retained ordinary English words in a Chinese translation or unsupported direction are reported; original text remains. Conservative guards can reject legitimate lower-case names or awkward outputs. This prototype does not promise professional human translation quality.

Limits: **600 characters/message**, **1 message/second/peer**, **200 accepted messages/session**, **20 retained messages**, **1,200 translated characters**, and **4 pending chat processing tasks globally**. Exact replay of a retained message is idempotent; conflicting IDs or evicted-ID reuse are rejected. Each task is session/record-bound; leaving/ending invalidates late updates, cancels work and clears history/seen IDs. Live chat and context-bearing suggestions bypass reusable text caches; private conversation content is not retained there. No chat is stored in SQLite. A viewer reconnect uses a fresh peer and does not recover the old private conversation, although the seller may retain its last-20-message window until End. Drafts wait for delivery confirmation, remain on error/timeout and clear on session/product changes.

Incoming viewer messages receive genuine question/topic classification. Live insights count only actual retained records; total viewer messages, classified messages, model-labeled product questions/objections and per-topic counts are distinct. Topics/talking points are interpretations, not viewer reactions, sales/conversion figures or market research. Simulated purchases keep their existing explicit simulation labels.

## Resource coordination and failure handling

One dedicated commerce executor thread owns the initialized MLX model, generation and text translation. At most **8 submitted/running items** are retained, including cancelled waiters until the worker consumes them. This avoids accumulating cancelled WorkItems in ThreadPoolExecutor's internal queue. Calls time out after 45 seconds including queue wait; per-generation token processing has a 20-second deadline and at most 600 output tokens, with at most one validation retry. Input ≤4,096 tokens, KV bound 8,192, MLX allocation-cache limit 64 MiB. These bounds do not guarantee a native GPU kernel can be forcibly interrupted instantly; cancellation is checked between generated tokens and late session results are suppressed.

Analysis submits one review at a time, allowing chat/suggestions to interleave. The accepted speech executor remains separate; signaling never awaits model inference inside its registry lock. Queue saturation errors are explicit. Reusable non-context preparation translations/question interpretations are bounded to 128 entries each and cleared on app shutdown; live/private context does not use them. Models unload and tasks shut down on app close. No distributed service, vector database, ORM, training or external broker.

## API and verification

| Method / endpoint | Meaning |
| --- | --- |
| GET `/api/intelligence/status` | Installed/initialized/provider/pending/load-time diagnostics; no inference |
| POST `/api/intelligence/products/{id}/analysis` | Explicit analysis/reanalysis, returns workflow status |
| GET `/api/intelligence/products/{id}/analysis` | Cached/progress/stale status or null |
| POST `/api/copilot/suggest` | Bounded typed preparation request; seller reviews result |
| WebSocket `/api/live/signaling` | Existing signaling plus typed private chat events |

Schema/TypeScript are regenerated from canonical Pydantic contracts. Analysis limits/invalid input return 422; concurrent reanalysis 409; workflow capacity 429; synchronous provider unavailability 503; background workflow/chat errors are explicit typed states. No new auth/public deployment claim.

```sh
# Deterministic protocol tests only; no mock production providers:
uv run --project backend --extra speech --extra intelligence pytest backend/tests -q
# Genuine local models, including accepted speech inference:
COMMERCE_INFERENCE=1 SPEECH_INFERENCE=1 HF_HUB_OFFLINE=1 uv run --project backend --extra speech --extra intelligence pytest backend/tests -q -s
cd frontend
COMMERCE_REAL=1 SPEECH_REAL=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test
# Actual unavailable-provider configurations, separately:
COMMERCE_REAL=1 COMMERCE_FAILURE=1 SPEECH_REAL=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test --grep 'unavailable commerce provider'
COMMERCE_REAL=1 SPEECH_REAL=1 SPEECH_FAILURE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test --grep 'unavailable real provider'
```

The browser's commerce test requires the existing generated intelligible speech fixture (see the speech guide), installed weights and Chrome, and uses synthetic camera/product/review/evidence/rate fixtures only in temporary data stores. It verifies a genuine analysis, source references, seller session/two receive-only contexts, a translated Chinese question, grounded draft, explicit seller send, translated response, ongoing actual media/subtitles/prices, live reanalysis and a scoped simulated purchase. Default runs skip genuine acceptance rather than substituting fake AI. Exact results, current desktop screenshots and quality/performance limits are in [the implementation report](task006-008-implementation-report.md).
