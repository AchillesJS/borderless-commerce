# TASK-003 media and signaling guide

## What runs locally

One FastAPI process and the existing SQLite catalog; one Vite frontend. The seller captures native browser camera/audio tracks. One `RTCPeerConnection` per viewer sends those same source tracks over WebRTC's encrypted media transport. Independent viewer contexts receive remote tracks via `ontrack`. The Live registry routes JSON control messages only; WebRTC audiovisual frames never pass through that JSON socket or Python. TASK-004 separately copies microphone PCM to its dedicated binary analysis endpoint, described in the speech guide.

The topology is bounded: one seller plus **at most three viewers per session**, at most 16 sessions per backend process. Upload/encoding work grows with viewers; this is not a scalable broadcast system. `iceServers: []` deliberately uses host candidates without external STUN/TURN. The verified target is same-machine Chrome contexts at loopback. LAN connectivity is network-dependent and unverified; NAT/internet operation is not promised. No SFU, cloud service, paid infrastructure, model provider or new dependency is required.

Use one Uvicorn worker, without automatic reload during demonstrations: sessions are in memory, not shared across workers, and disappear when Python restarts. SQLite stays schema version 2; sessions do not create a migration or seed products.

## Session and role lifecycle

`/api/live/signaling` is separate from the unchanged `/api/live/ws` TASK-001 diagnostic ping/pong endpoint.

1. Seller explicitly enables camera **and** microphone, sees muted local preview, then clicks Start stream.
2. Seller opens one signaling socket and registers a client-generated UUID with role seller. Server creates a stable UUID session in starting state, returns registered/snapshot, and accepts seller's live transition.
3. Viewer enters the session ID (or opens the seller's join link) and explicitly clicks Join stream. The viewer never calls `getUserMedia`. It registers a unique peer UUID and role viewer in an existing live session.
4. Snapshots carry seller ID, viewer ID list, state and active product ID. Seller creates an offer only for each newly registered viewer; viewer answers. Media state reports the actual connected PC count, alongside joined registrations.
5. Viewer Leave closes that socket and PC and removes registration. Seller End, seller socket loss, or Studio unmount ends the entire session, emits stopping/ended, closes peer sockets and releases source tracks. End also releases prepared devices before a stream has started.
6. Session entries and peer registrations are deleted on termination. A dead ID cannot be joined again. A restarted seller creates a new session/link. Starting/live/stopping/ended/error are explicit states; idle is the client state before starting/prepared preview.

UUID roles isolate local sessions; they are not authentication or access control. Never expose this unauthenticated app publicly. A different browser tab/context can join using the link; a copied loopback link on another computer points at that computer, not the seller.

## Canonical typed protocol

`SignalEvent`, `SessionSnapshot` and `IceCandidate` are defined in `backend/app/schemas.py`, exported with the existing Pydantic → JSON Schema → TypeScript workflow. The original StreamEvent is unchanged.

| Event | Direction/meaning |
| --- | --- |
| register | First client message: peer_id, role, session_id for a viewer; seller must omit/null session_id. |
| registered | Server confirmation with assigned/bound peer_id and full snapshot. |
| snapshot | Server session state, registered viewer IDs and canonical product_id (or null). |
| live | Seller-only starting→live transition. |
| offer | Seller→one viewer, required target_id and SDP. |
| answer | Viewer→seller, required target_id and SDP. |
| ice | Opposite-role peer→target in the same session; typed ICE candidate object. |
| product | Seller-only canonical product UUID, or null to clear. Catalog lookup validates the ID; no duplicate product store. |
| heartbeat | Registered browser sends every 10 seconds; server returns snapshot. |
| leave | Viewer departure (seller departure ends its session). |
| end | Seller-only termination. |
| error | Server reports malformed data, invalid role/state/identity/target/product or capacity. UI displays a clear error and stops the affected client. |

Sender identity is determined by the registered socket. Clients cannot override sender_id, peer_id, role or session scope on subsequent events. Targets must be registered, in the same session, and of the opposite role. Only seller offers and viewer answers. The registry serializes mutations so capacity and duplicate-peer checks are atomic. No cross-session broadcast or product leakage is performed.

Native browsers validate SDP semantically; server validates envelope types and bounded payloads. It does not pretend to implement a media server or SDP parser. Events for unregistered peers, duplicate peer IDs, unknown roles, invalid fields or missing required signaling payloads are rejected. Binary WebSocket payloads are rejected (1003).

## Limits and cleanup

- Signaling JSON: **131072 UTF-8 bytes (128 KiB)** per message. SDP field: **98304 characters (96 KiB ASCII SDP)**. Candidate field: **4096 characters**. Limits leave room for normal two-track SDP plus envelope while rejecting unbounded content. The original ping endpoint still rejects text above its original 8192-character application limit.
- Start Uvicorn with `--ws-max-size 131072` so valid SDP larger than 8192 bytes can reach signaling. Application-specific limits remain in place; raising the transport cap does not enlarge the ping handler's own limit.
- Unregistered sockets time out after 10 seconds. Registered sockets idle for 45 seconds close and clean up; browser heartbeat is 10 seconds. Outgoing JSON sends are bounded to 2 seconds. Transport ping/pong supplies an additional browser/network dead-peer signal.
- Each client keeps one session socket and a map keyed by remote peer UUID. Seller creates only one PC per viewer; viewer accepts only the seller's first offer for that PC. Candidates received before the corresponding remote description are queued and flushed after `setRemoteDescription`; queue capped at 256 candidates per remote peer.
- Negotiation has a 15-second connection deadline. An established disconnected ICE path gets a five-second recovery window; a still-disconnected or failed connection closes the signaling path and releases PCs. Seller fails closed, ends capture/session and requires explicit restart. Viewer reconnects at most **three times with 1, 2, 4 second backoff**, replacing old PCs and using a fresh peer UUID. The budget does not reset on every successful socket open. Terminal server errors/ended sessions stop retries; stale-target errors remove only the departed peer, and unavailable product selection can be corrected without ending media; user Leave/unmount cancels pending retries.
- End/unmount invalidates pending capture requests, detaches callbacks, clears heartbeat/retry/negotiation timers, closes sockets/PCs, stops receiver tracks and seller tracks, and clears video srcObject. A late-resolving permission request immediately stops its acquired tracks. React StrictMode mounts acquire nothing automatically.
- Server authoritative entries are removed before notification awaits, and disconnect cleanup is shielded from cancellation to prevent stale registrations. Viewer counts are recomputed when a PC is removed.

Device selection is available before acquisition; device names may be hidden until permission. End/release before selecting another device. Camera/microphone toggles change original track.enabled without renegotiation. Track ended events (e.g. device removal) end the session and release the remaining input. Devices that fail silently or browsers that omit device events may need manual End/restart. Viewer video has controls plus an explicit Play audio & video action when `play()` is rejected by autoplay policy. Seller preview is always muted to prevent local feedback.

## Product synchronization

The session stores only product_id. TASK-005 seller/viewer cards fetch the localized projection of the existing canonical catalog, including localized names/descriptions, integer minor-unit price/currency, origin, synthetic flag and all four compliance statuses. Nulls remain visibly unknown; no inferred claims, tariff decisions or approvals. TASK-005 adds separately labeled exact currency estimates through the local rate registry; canonical prices are unchanged. No selected product has a clear empty state. Selecting another product broadcasts a state snapshot and fetches a new card without touching tracks or PCs.

The seller's picker loads up to 500 products, sufficient for the small local MVP; the full catalog retains its existing pagination. Session IDs/selected product IDs are ephemeral; catalog records retain TASK-002 persistence. Updates to catalog facts for the *same* selected ID are read when the card remounts/rejoins; there is no automatic same-ID catalog-change notification in TASK-003.

## TASK-004 boundary (historical TASK-003 design)

TASK-004 now implements the local adapter and segmented speech/translation path described in [the speech guide](speech-translation.md). The following records the original TASK-003 boundary; it is not a claim that the current speech implementation is absent.

`useMedia('seller')` exposes the route-owned `MediaSession` and `MediaState`. `state.local.getAudioTracks()[0]` is the active original microphone track, and `state.snapshot.session_id` is the active stream ID. A future audio adapter should subscribe to this lifecycle, never call `getUserMedia` a second time, and never stop or mutate the source track owned by Studio.

An adapter can use a separate MediaStream containing the microphone track with MediaRecorder for timed encoded chunks, or Web Audio/AudioWorklet for timestamped PCM. Choice of encoding/worker/model/provider is deliberately deferred. If a cloned track is used, the adapter owns and stops that clone; clones have independent enabled flags, so it must gate processing on the **original** microphone track's enabled flag. Studio mute sets enabled=false (silence in WebRTC), which is not equivalent to the browser's track mute event. Do not submit chunks captured while disabled; discard/pause pending speech processing across mute and after End/unmount.

Associate each future chunk with session_id, a monotonically increasing sequence and capture start/end offsets measured against a monotonic session clock (`performance.now()`), plus a UTC anchor when the live session begins. Keep capture time distinct from recognition arrival time. Future typed transcript/translation envelopes should reference the session, chunk offsets, source language and intended viewer language/peer. Deliver subtitles only to registered intended viewers via the session router after extending canonical contracts. They must not be mixed into SDP, raw video frames, or claimed present today. No STT, transcript, translation, subtitle, TTS or provider was selected in TASK-003.

## Recording and competition portability

Recording is optional and not part of the required transport path. No hidden recording or external upload is performed. A browser's MediaRecorder MIME support alone is not proof of a reliable competition-ready MP4 export; codec/container support varies. The implemented task prioritizes tested live transport and cleanup. See the implementation report for the actual optional capability assessment and what was left unimplemented.

If later recording produces WebM, preserve the original privately and validate a separate conversion on approved equipment, for example `ffmpeg -i input.webm -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart output.mp4`, then inspect with ffprobe and play the result. This is a future preparation workflow, **not a command verified in TASK-003**, and requires separately approved ffmpeg/software. Never claim a .webm rename is MP4 conversion.

Camera/microphone capture requires a secure context and browser/OS permission. Modern Chrome treats localhost/127.0.0.1 as potentially trustworthy; HTTP LAN IPs are not generally equivalent. LAN usage requires deliberately configured secure origins/HTTPS and allowed signaling origins, plus compatible network routes/firewalls. None of this establishes organizer equipment compatibility, software approval, independent creation compliance or Chinese presentation readiness. Use headphones/avoid feedback for real demonstrations.

Primary API references: [W3C WebRTC](https://www.w3.org/TR/webrtc/), [W3C WebRTC statistics](https://www.w3.org/TR/webrtc-stats/), [Mozilla getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder).

## TASK-005 localization and simulated commerce

`viewer.preference` / `viewer.preference.updated` bind retail currency and display language to the actual registered viewer UUID, with strictly increasing revisions. Existing `speech.preference` retains its independent revision/routing behavior. Currency/display changes never call speech control, acquire media or create PCs; reconnect resends both preferences for the fresh peer. Product ID remains the only catalog state in SessionSnapshot. Abortable keyed HTTP projections prevent stale product/locale/quantity responses, without polling.

`commerce.purchase` carries a bounded quantity, active product UUID, request UUID, product revision and snapshot ID. Server identity comes from the live socket, not client role fields. The server checks active product and currency, recomputes exact totals from the catalog, rejects changed quotes, and sends `commerce.receipt` only to that seller and requesting viewer. Exact request-ID replay is idempotent while product/currency remain active; conflicting reuse is rejected. At most 50 receipts per session, cleared on end. Nothing is persisted as a sale. See [localization](localization.md) for detailed contracts/semantics.

## TASK-006/008 private chat extension

Canonical `chat.send` takes a bounded typed ID/text/language/reply reference. `chat.update` supplies session-bound private original/translated history and seller-only live question statistics. Actual socket identity determines sender/role/session. Seller replies require a retained connected-viewer question ID; no arbitrary recipient. Original delivery precedes genuine local English↔Chinese text translation on the commerce worker. Errors retain original text and never touch PCs, spoken audio/subtitles or product/currency state. Twenty-message history, 200 lifetime IDs, one message/second/peer, four chat tasks and termination cancellation bound resources. Live/private context bypass reusable text caches. See [commerce guide](commerce-intelligence.md) for privacy, topic counting, no-auto-send controls and exact contracts.
