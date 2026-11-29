# TASK-003 implementation report

November 30, 2026 (Asia/Shanghai). Built on accepted commits `17b99f9` and `6d467a1`; initial working tree was clean. Reviewed README, architecture, risks, data/API guide, TASK-002 report, existing WebSocket contracts/origin handling and canonical catalog APIs. No remote was configured or used. TASK-004 has not been started.

## Delivered behavior

- `/studio` now acquires native camera and microphone only after explicit user action, enumerates available inputs, previews locally with muted playback, toggles original track.enabled, creates a session, shows an independent-viewer link, selects catalog products and ends/releases devices.
- `/live` joins by session UUID and receives remote WebRTC audio/video without acquiring any local input. It displays connection state, product details and all entered compliance states, supports leaving, and supplies a playback action when autoplay is blocked. The original TASK-001 ping/pong diagnostic remains accessible and unchanged.
- FastAPI `/api/live/signaling` owns in-memory sessions and socket-bound roles/UUIDs. It routes validated SDP/ICE only between intended opposite-role peers in the same session, validates products through the existing catalog, and notifies peers of session/product/departure changes.
- Topology is one seller with up to three viewers, maximum 16 concurrent local sessions, one backend process. Native media goes directly through RTCPeerConnection, never JSON frames or Python. `iceServers: []`; no external STUN/TURN, SFU, paid service, extra process, dependency or SQLite migration.
- Viewer reconnection is bounded to three attempts at 1/2/4 seconds, with old PC/socket cleanup and fresh peer IDs. Seller signaling loss ends capture and requires explicit restart. Termination/unmount clears timers, stops local/remote tracks, detaches callbacks and closes PCs/sockets. Pending capture results after unmount are stopped. Registry cleanup removes authoritative entries before awaited notifications.
- Canonical Pydantic signaling/candidate/snapshot contracts regenerate JSON Schema and TypeScript. Transport cap raised to 128 KiB for legitimate SDP; original ping handler retains its 8192-character application bound. SDP is capped at 96 KiB characters, candidate text at 4 KiB, pre-description ICE queue at 256 per remote peer. Registration timeout 10 seconds, heartbeat 10 seconds, idle timeout 45 seconds, outgoing sends 2 seconds, initial connection deadline 15 seconds.
- Product cards use existing canonical IDs/API, preserve null/unknown facts, label synthetic records, and never infer tariffs or approvals. Product selection changes do not replace media PCs/tracks. Existing catalog/imports and four module routes are preserved.
- Added media/signaling architecture guide, TASK-004 audio-consumption boundary and risks. No STT, transcripts, translation, TTS, subtitles, AI, virtual scenes, currency conversion, public hosting or external publication.

## Baseline verification

Executed the accepted suite before changes: **40 backend tests passed (0.54 s)**; canonical contracts and frontend build passed; **7 Chrome browser tests passed (2.9 s)**. Initial Git status was clean at `6d467a1`.

## Environment and exact commands

macOS ARM64; Python 3.12.14; standard Node 24.22.3; pnpm 11.25.0; installed Google Chrome. The existing desktop-specific settings were used:

```sh
export UV_CACHE_DIR=/private/tmp/borderless-uv-cache
export PATH=/Users/achilles/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH
```

All browser runs use localhost servers and fresh temporary SQLite files. Browser/process/local Git execution permission was granted for the requested checks. Application dependencies and their lockfiles are unchanged; no network service is required at runtime.

| Actual command (repository root unless noted) | Observed result |
| --- | --- |
| `uv run --project backend pytest backend/tests -q` | **53 passed in 0.64 s**, including all 40 accepted tests and 13 session/signaling cases; one existing httpx deprecation warning. |
| `uv run --project backend ruff check backend scripts` | Passed. |
| `uv run --project backend ruff format --check backend scripts` | Passed; 21 files formatted. |
| `uv run --project backend python scripts/export_contracts.py --check` | Passed. |
| In frontend: `pnpm contracts:check` | TS_Passed. |
| In frontend: `pnpm build` | Passed; TypeScript + Vite, 47 modules, 292.58 kB JavaScript / 92.90 kB gzip; final 366 ms build. |
| In frontend: `PLAYWRIGHT_CHANNEL=chrome pnpm test` | **14 passed, 1 skipped (24.8 s)** after final stale-async cleanup guard; physical probe is opt-in. |
| In frontend: `PLAYWRIGHT_CHANNEL=chrome REAL_HARDWARE=1 pnpm test` | **14 passed, 1 skipped (25.7 s)**. All 7 accepted browser tests pass. Hardware probe skipped after explicit system permission denial; synthetic native media and failure/cleanup tests pass. |
| In frontend: `PLAYWRIGHT_CHANNEL=chrome MEDIA_SOAK_SECONDS=600 pnpm test --grep 'real media'` | **1 passed (10.1 minutes)**. Held two native media connections for 600 seconds, then completed reconnect/departure/termination/unmount checks. |
| `git diff --exit-code -- backend/uv.lock frontend/pnpm-lock.yaml backend/pyproject.toml frontend/package.json` | Passed; manifests/lockfiles unchanged. |
| `uv sync --project backend --frozen --offline` | Passed, 30 locked dependencies checked. |
| `git diff --check` | Passed. |
| `git remote -v` | Empty; no remote publication. |

Default `pnpm test` uses explicitly synthetic media for the positive media test and skips physical hardware probing unless opted in. Negative permission/device/transport tests inject failure conditions and are not counted as positive audiovisual proof.

## Actual media evidence and performance

Positive media tests launch native Chrome with fake-device video and a generated 48 kHz synthetic 440 Hz sine-wave WAV input. There is one seller context and two independent viewer contexts. Receiver `getUserMedia` is instrumented to throw if called; the call count remains zero. Native receiver inbound RTP statistics show decoded video frames, growing audio packets/bytes/samples and nonzero audio energy. HTMLVideoElement frame counters also advance. This establishes actual remote audiovisual delivery, rather than duplicated local previews or mocked SDP success.

| Observed metric | Synthetic-media result |
| --- | --- |
| Both viewers established, including page/join/readiness checks | **1156 ms** (application-level measured interval, not network-only latency). |
| Source capture settings | Video 1280×720, 20 fps; audio 48 kHz mono. |
| Receiver resolution | Initial readiness sample 320×180; sampled adaptive resolutions 480×270, 960×540, then **1280×720** on both at the end. No constant-HD guarantee. |
| Sampled receiver frame rate | **19–21 fps**; final 20 fps each. |
| Continuous hold | 600-second configured hold; **60 two-viewer samples**, about 10 seconds apart. Initial-to-last timestamps span 600.246 seconds. |
| Decoded/rendered frames at end | Viewer 1 **12017**; viewer 2 **12014**. Frame counters advanced at every captured interval. |
| Inbound audio at end | **2,435,035 / 2,434,543 bytes**, **30,062 / 30,056 RTP packets**, **28,856,160 / 28,849,920 samples**. |
| Receiver audio energy | Nonzero initially and at end; final totalAudioEnergy about **0.434836 / 0.432710**. This is transport/decoded-audio evidence, not a listening-quality judgment. |
| Connection stability | One connected receiver PC per viewer throughout all samples, no forced reconnect during the hold, no growing PC count. Audio bytes and video frames strictly increased in every consecutive sample (also independently checked from saved JSON). |
| Cleanup after hold | Explicit leave reduced seller count; end/unmount closed test PCs and stopped all acquired source tracks. Viewer reconnect was verified after the hold. |

These are observations from this local test, not general performance benchmarks or measurements of physical hardware. The final short regression was rerun after small lifecycle refinements (clearing ended snapshots, disconnected-path grace, and stale-target handling); the long hold exercised the same unchanged media transport path.

Product A→B synchronization was observed on both viewers while their PC counts and remote track IDs remained unchanged. Mute/camera controls changed the original track enabled flags; reenabled tracks continued transporting media. Viewer signaling loss reconnected using real sockets and new PCs; departure reduced seller count; seller End and route unmount closed PCs and stopped captured tracks. Separate failure tests cover permission denial, absent/busy devices, unsupported WebRTC, bounded reconnect exhaustion, seller socket loss and a reproducible device-ended event.

A separate host-device probe launched Chrome **without fake media flags**, granted browser camera/microphone permissions, attempted getUserMedia and timed out after ten seconds. The browser was closed and no media content was recorded or saved. This does not establish physical camera/microphone acceptance, nor distinguish OS permission, device availability and headless capture restrictions. The final opt-in probe returned **NotAllowedError: Permission denied by system** and was reported as skipped, not passed. Physical hardware acceptance remains blocked by system permission. Allow Chrome camera/microphone access in macOS privacy settings and rerun the documented opt-in probe for a separate hardware check.

## Optional recording assessment

After the required native media checks passed, Chrome reported MediaRecorder.isTypeSupported=true for `video/webm;codecs=vp8,opus`, `video/webm;codecs=vp9,opus`, and `video/mp4;codecs=avc1.42E01E,mp4a.40.2`. This is a capability observation only: no recording or MP4 file export/playback reliability test was performed. Optional recording was deferred to keep the verified live pipeline and device ownership narrow; MP4 export is not claimed to work reliably.

Recording remains optional and was not implemented in the verified live path. No hidden recording or upload occurs. MIME capability probes alone do not validate reliable MP4 output or competition compatibility. The guide documents a separate future WebM→H.264/AAC MP4 conversion workflow; that ffmpeg conversion was not executed in TASK-003. A WebM recording is never claimed to be MP4.

## Screenshots and measured artifacts

Visually inspected final desktop captures (local ignored test outputs):

- [Studio](../frontend/test-results/media-real-media-independe-cda99-cts-lifecycle-and-stability/studio-desktop.png)
- [Independent viewer](../frontend/test-results/media-real-media-independe-cda99-cts-lifecycle-and-stability/viewer-desktop.png)
- Short-run metrics: `frontend/test-results/media-real-media-independe-cda99-cts-lifecycle-and-stability/media-metrics.json`.
- Full ten-minute metrics preserved at `/private/tmp/borderless-task003-soak-metrics.json`; a separate post-run check confirmed both counters increased in every consecutive sample. Summary at `/private/tmp/borderless-task003-summary.json`; full run log at `/private/tmp/borderless-task003-soak.log`.
- Final default regression log at `/private/tmp/borderless-task003-final-regression.log`; opt-in full browser log at `/private/tmp/borderless-task003-final-browser.log`; hardware result preserved at `/private/tmp/borderless-task003-hardware-final.json` (later default test runs replace their ignored output directory).

Screenshots depict synthetic Chrome test video and clearly labeled synthetic product fixtures, not real products or market data. Raw test artifacts are ignored/local, not included in Git. Automated tests can recreate them.

## Acceptance and limitations

All 14 acceptance criteria are met within the explicitly synthetic, native Chrome/loopback verification scope. Actual WebRTC video/audio, two simultaneous independent viewers, product changes without media replacement, cleanup and bounded reconnect are demonstrated. Physical capture is not accepted because the real host probe was blocked by system permission. LAN/NAT/organizer devices remain untested. No unrun physical check is represented as passed. Optional recording was assessed but not implemented.

- Same-machine Chrome/loopback is the tested media target. LAN, NAT/internet streaming, other browsers, organizer equipment and approved software remain unverified. Camera capture needs a secure context and OS/browser permission; HTTP LAN IPs are not equivalent to localhost. No internet/public broadcasting claim.
- Peer-to-peer upload/encoding cost grows per viewer. Two concurrent media viewers are measured; backend capacity validation covers the three-viewer limit. No SFU/scaling guarantees. One Uvicorn worker; backend restart or reload discards sessions.
- Local UUID roles are isolation, not production authentication. Do not expose publicly. No identity documents, credentials, actual market reviews or invented product/compliance facts were added.
- Product picker loads up to 500 catalog entries. Same-selected-ID catalog edits are fetched on remount/rejoin, not pushed automatically. Product-ID changes synchronize without media renegotiation.
- Viewer retry budget is bounded across a join attempt. Seller disconnect deliberately fails closed for predictable cleanup; restarting creates a new link. Browser ICE failure timing can vary with real networks.
- Physical audio output/hearing quality, real camera lighting, thermal/power/CPU profiling, LAN jitter and organizer equipment were not certified. Audio evidence is receiver RTP/sample/energy statistics with synthetic input.
- Existing Starlette/httpx deprecation and color-environment warnings remain. The unchanged diagnostic socket can produce Vite EPIPE/ECONNRESET logs during StrictMode navigation; actual ping/pong assertions pass. Initial media testing exposed a stale connected-count recomputation and close-path exception; both were fixed before the successful checks reported above.
- Chinese commercial presentation/defense, independent creation rules, software/AI-development approval and submission receipt require separate competition preparation. Technical readiness establishes none of these.

The requested local commit is `feat: implement live studio and WebRTC media pipeline`; consult `git log -1 --oneline` for its identifier. No push or publication. All verification processes are stopped before delivery.
