# Architecture decisions — TASK-001

## One local application

Use a modular monolith: one Python 3.12/FastAPI backend, one React/TypeScript/Vite frontend, and one SQLite database. No Redis, message broker, cloud account, private repository, or external AI service is needed. This keeps the demonstration small and repeatable on macOS ARM64. Lockfiles record actual dependency versions.

The four frontend routes have separate components. Backend module packages reserve matching boundaries; only Live currently exposes behavior. Intelligence will own review analysis and market insights; Studio virtual staging and cultural stories; Live communication and localization; Copilot assistance grounded in verified product evidence. Empty module packages deliberately provide no pretend AI endpoints.

## Request and storage paths

Browser → Vite `/api` HTTP/WebSocket proxy → FastAPI → SQLite. Bind both development servers to loopback. HTTP CORS and explicit WebSocket origin validation permit only configured frontend origins. Native clients without Origin are allowed. This is a local demonstration, not an authorization system.

SQLite bootstrap runs during FastAPI lifespan, before serving requests. Connections are short lived and transactions commit/rollback via context managers. WAL and a five-second connection timeout support local development. The version-1 schema contains a version marker and a product JSON document table; it starts empty. Health checks read the version marker and return 503 when unavailable. No persistence API, full migration framework, review storage, or event history is promised yet. A version marker is a foundation for future migrations, not a completed migration system.

## Shared contracts

Pydantic models are canonical → deterministic JSON Schema → generated TypeScript. Check both generated files for drift. Product monetary values are integer minor units plus currency; currency-specific decimal rules remain future domain logic. Reviews require source and synthetic labels. Verified facts and evidence sources have explicit fields but are not automatically verified: future ingestion must establish provenance before Copilot uses them.

The v1 stream envelope carries UUID, timestamp, type, version, and a bounded message. Accepted client messages are ping only; the server emits ready, pong, or error. Pong preserves the request ID. Malformed events receive a recoverable error; oversized text messages close the socket. Uvicorn's documented command adds a transport size limit. Nothing in this endpoint represents media or multi-viewer broadcast.

## WebRTC-compatible direction

Keep media separate from JSON control events. A future browser `RTCPeerConnection` adapter can use a separately specified signaling contract for SDP offers/answers and ICE candidates. WebSocket control transport can carry that signaling after session authorization and routing are designed. Video/audio packets must flow over WebRTC media transport, not this JSON socket. No codec, media server, STUN/TURN provider, recording, or SFU is selected or implemented in TASK-001. NAT traversal, HTTPS/camera permissions, equipment capture support, and multi-viewer scaling need explicit validation before claiming video functionality.

## Failure and deployment boundaries

Frontend health has a five-second timeout and reports failure visibly. Live reports connect/disconnect status and supports a manual ping; automatic reconnection and delivery guarantees are deferred. No external calls are needed after dependency installation. Production static hosting needs explicit same-origin `/api` HTTP and WebSocket forwarding; Vite preview is not a combined deployment. Keep to the verified dev-server flow for the first demo.

Implementation references: [FastAPI WebSocket testing](https://fastapi.tiangolo.com/advanced/testing-websockets/), [lifespan testing](https://fastapi.tiangolo.com/advanced/testing-events/), [Vite configuration](https://vite.dev/config/).

# TASK-002 decisions and changes

The original TASK-001 decisions above remain historical context. TASK-002 adds `app/catalog/` as shared domain infrastructure available to Intelligence, Studio, Live and Copilot, inside the existing FastAPI process. It owns canonical product/evidence persistence and REST APIs, not AI behavior. The four feature routes and WebSocket protocol remain unchanged. The shell adds `/catalog` and `/catalog/:productId`; the Chinese-first interface shows provenance, synthetic labels, unknowns, entered compliance states and original integer price units.

Schema v2 retains the original two-column `products` table and every existing product document byte-for-byte. Startup executes `BEGIN IMMEDIATE`, creates evidence/review tables with foreign keys and per-product indexes, creates one-per-product culture/compliance tables, and atomically replaces the v1 version-marker table (whose CHECK constraint was fixed to 1). No seeds are inserted. Reinitialization is idempotent; unknown/future versions fail without changing schema/data. Failed DDL rolls back. SQLite WAL, timeout and short connections remain. There is no ORM, migration service or downgrade. Back up databases privately before upgrade; the old application is not compatible with the new version marker.

Each imported entity keeps its original source reference and factual/review text in a validated JSON document, with relational product IDs enforcing ownership at the database level. Evidence-ID collections inside product/culture/compliance documents are checked in the same write transaction for uniqueness, existence and matching product. Evidence and reviews are immutable through this API, so existing links cannot become dangling or silently change verification status. All import routes are insert-only and batch-atomic; duplicate IDs reject the full batch. Synthetic classification is mandatory and cannot be removed via product updates. Synthetic evidence/reviews require a synthetic parent product.

Canonical Pydantic contracts are extended rather than duplicated. Request validation remains FastAPI/Pydantic; exported JSON Schema uses serialization mode with defaults marked required, so generated TypeScript describes complete responses. Optional request fields retain documented defaults. Legacy `verified_facts`/`evidence_sources` are preserved but never promoted to verified evidence. Product currency validation uses a checked-in official SIX code snapshot; there is no network request at app startup and no dependency/lockfile changes.

Compliance is a record of manual decisions, not a rule engine. Defaults are all unknown; decided states require notes and manually verified same-product evidence. Cultural fields can remain unknown and keep evidence references. No origin-to-tariff inference or automatic verification occurs. Notes and status are user assertions, not authentication or proof of external approval. A full provenance audit trail, jurisdiction-specific compliance rules and evidence amendment lifecycle are deferred; see [data guide](product-data.md) and [risks](risks.md).

# TASK-003 media architecture

Historical notes above describe the earlier milestones. The Live module now owns a bounded in-memory signaling registry at `/api/live/signaling`; `/api/live/ws` remains the original connectivity endpoint. Studio owns camera/microphone acquisition and seller controls. Live owns receive-only viewer media. Shared route-owned browser media infrastructure is in `frontend/src/media/`; it uses native MediaStream/RTCPeerConnection and explicit teardown under React StrictMode. Backend modules remain in the single FastAPI process, and SQLite remains schema v2 with unchanged catalog persistence and dependency lockfiles.

One seller creates one PC per viewer (maximum three), using host ICE candidates with no external STUN/TURN. FastAPI forwards typed SDP/ICE only between opposite-role peers in the same session. Source media goes over WebRTC, never the JSON transport. Canonical schemas include signaling/snapshots/candidates. Server session IDs, peer roles, product ID snapshots, bounded message sizes and disconnect cleanup are explicit. Product data remains in the TASK-002 catalog and is fetched by canonical ID; product changes do not renegotiate media.

Session state is intentionally ephemeral, with a one-worker constraint. Seller loss ends the session; viewers have bounded reconnect attempts with fresh registrations. Ending/unmounting releases media/PCs/socket/timers. This favors predictable local demonstration behavior over unsupported internet connectivity. See [media/signaling guide](media-signaling.md) for protocol, limits, speech-processing boundary, recording decision and portability requirements, and [TASK-003 report](task003-implementation-report.md) for observed media evidence/performance.


# TASK-004 local speech and translation

The accepted MediaSession remains the source-track owner and native WebRTC sender. A dedicated adapter-owned AudioContext/AudioWorklet consumes the existing microphone track, downmixes/resamples mono 16 kHz PCM and sends bounded binary packets to `/api/speech/audio`. No raw audio is sent on JSON signaling. A seller-only scoped capability, live peer identity and generation bind ingestion; source/sequence/timestamps/PCM size are validated. Viewers never acquire or upload microphone audio.

`app/modules/speech/` adds bounded segmentation and one off-event-loop inference worker within the existing FastAPI process. The optional local runtime shares CTranslate2 for Whisper tiny.en recognition and Marian OPUS int8 English→Simplified Chinese translation. Models load/warm once on explicit activation, never at normal startup or for each segment. Four queued segments globally, one outstanding per session and bounded durations prevent uncontrolled backlog; failure does not modify media PCs or catalog.

Original transcripts and localized final subtitles use extended canonical contracts over session-scoped signaling. Viewer preference revisions and session generations protect routing and cancellation. Mute/disable/disconnect/end discards partial/queued audio and caches, invalidates late native results, and releases adapter resources without mutating Studio-owned tracks. The backend stores no raw recordings or transcripts in SQLite; schema remains v2. Only the optional backend dependency extra/lockfile changes; frontend dependencies remain unchanged.

The browser UI adds explicit activation/readiness, English source, original transcript/processing diagnostics and independently selected English/Chinese subtitle layers. No currency conversion, cultural advertising rewrite, TTS or additional AI module. [Speech guide](speech-translation.md) covers format/auth, segmentation, bounded queues, model licenses/setup and known quality limits; [TASK-004 report](task004-implementation-report.md) separates mock protocol tests from genuine inference/media measurements.

# TASK-005 commercial localization

`app/localization/` is shared domain infrastructure in the existing monolith, alongside catalog and speech. Pydantic remains canonical; generated schema/TypeScript cover validated snapshots, retail metadata, exact quote projections, independent viewer preferences and explicitly simulated receipts. No dependencies or lockfiles change, and SQLite remains v2: a single validated local JSON rate snapshot is sufficient. Optional import is an atomic file replacement; startup never downloads or seeds rates.

Canonical catalog price remains integer minor units with explicit null. Six supported retail exponents come from the official SIX snapshot. Rate strings become Decimal then exact Fraction arithmetic, including inverse and at most two legs through the declared shared base. Target minor-unit HALF_UP rounding happens after canonical quantity multiplication; UI consumes server-formatted strings rather than floating-point calculations. Original price and estimated price/provenance remain separate. Unverified/rejected/missing rates cannot produce estimates; synthetic rates can price synthetic test products only. [Localization guide](localization.md) documents date/source and safety policies.

Live composes the same remote audiovisual stream, independently revisioned speech subtitles, and abortable HTTP catalog projections keyed by product/locale/currency/quantity. Preference changes and product switching do not touch media tracks, model loading or speech control. Existing catalog authoring/relationships/compliance are unchanged. Local images are preplaced restricted raster files, never arbitrary remote fetches.

Simulation requests use socket-bound viewer/session identity and active canonical product. Quotes are revalidated against product hash and snapshot ID. A bounded in-memory ledger provides idempotency and private receipts, with no payment, personal buyer information, real order or sales analytics. Ending the session clears it. One-worker loopback restrictions and accepted cleanup remain. Optional chat/Russian/prize draw were deferred to keep the verified P0 small.

# TASK-006/008 shared intelligence and private chat

`app/intelligence/` serves both Intelligence and Copilot within the accepted monolith. A single lazily initialized local MLX Qwen2.5-7B 4-bit provider performs validated per-review interpretation, question classification and bidirectional text translation on a dedicated bounded executor. The accepted speech executor/providers/audio ownership are unchanged. One review is submitted at a time; eight active/queued calls, four analysis workflows and four chat tasks bound work. Cancellation retains queue slots until consumed, suppresses late results and avoids orphaned executor WorkItems. No Redis, vector database, external API or separate inference service.

Canonical Pydantic contracts extend review interpretations, provenance-bearing reports, readiness, question meaning, grounded suggestions and private chat updates. Counts/proportions and sales talking-point selection are deterministic functions of validated individual findings and real supporting IDs. Complete-object JSON validation and exact source excerpts prevent invented record references/numerical aggregates. Review datasets are fingerprinted; up to 16 latest reports are cached in memory and stale reports are excluded from Copilot. No SQLite migration or durable analysis storage: v2/catalog documents are unchanged and restart clears caches.

Copilot interprets ordinary questions with the shared model, but factual drafts are assembled only from same-product verified evidence quotes. Cultural/compliance records and review observations are distinct context, never automatic proof. Sensitive unsupported claims are withheld through an explicitly labeled safety policy. Retrieval is conservative lexical matching, with incomplete relevance disclosed. No legacy verified-field trust, automatic tariff determination, transcript-derived facts or autonomous send.

Live chat extends the existing socket-bound signaling identity. Only seller and the corresponding viewer receive a conversation; seller replies bind a retained question ID. Original text precedes background translation/classification. Last-20 history, lifetime message/ID limits, rate limit, queue saturation, timestamps and cleanup are explicit. Live question counts derive solely from retained actual messages and model classifications. Live chat/private context bypass reusable preparation text caches; End cancels work and clears history. Studio reuses the standalone Copilot component; copying a draft and sending are separate seller actions. Currency/media/speech state is independent.

Only the optional Apple Silicon intelligence dependency/lockfile and relevant modules changed. New model selection, licenses, exact limits, storage decisions and test provenance are detailed in [commerce intelligence](commerce-intelligence.md) and [TASK-006/008 report](task006-008-implementation-report.md).
