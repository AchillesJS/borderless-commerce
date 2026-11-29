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
