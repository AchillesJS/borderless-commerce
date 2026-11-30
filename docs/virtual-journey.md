# Virtual Journey and simulated prize draw (TASK-007)

Start the application using the existing README commands. Enable camera/microphone, start a stream, select a canonical product, and explicitly import a JSON manifest in Studio. Join from another browser context using the viewer link. Select a scene, optionally enable presenter picture-in-picture, or return to live camera. Studio includes a muted broadcast preview in addition to the original camera preview.

No scenes, product research or historical assertions ship in normal content. DATA-001 must supply reviewed media, attribution and same-product evidence. Test content is explicitly synthetic and stays under `frontend/tests/fixtures/`; tests load it only in isolated databases and intercept a local asset URL.

## Manifest schema and import

`frontend/src/features/virtual-journey/manifest.ts` exports `JourneyManifest`, `JourneyScene`, `SceneKind` and the runtime `parseManifest(input, productId, verifiedEvidenceIds, syntheticProduct)` validator. Version 1 JSON has this shape (placeholders describe fields, not product research):

```json
{
  "version": 1,
  "productId": "canonical-product-uuid",
  "scenes": [{
    "id": "stable-scene-id",
    "kind": "culture",
    "titles": {"en": "Reviewed title", "zh-CN": "已审核标题"},
    "descriptions": {"en": "Reviewed description"},
    "media": "/journey-assets/reviewed-image.png",
    "evidence": ["same-product-verified-evidence-uuid"],
    "attribution": "Creator, source, license and modifications",
    "synthetic": false
  }]
}
```

Kinds are `product`, `origin`, `process`, `culture`. Camera is built in and needs no manifest record. IDs are unique lowercase letters/digits/hyphens, length 1–80; `camera` is reserved. Limit 24 scenes and 64 KiB per import. Titles/descriptions are nonempty language maps; each value and attribution is limited to 1,000 characters. English/Chinese metadata can be selected in the controls; missing languages visibly use available text. The outgoing canvas uses the English title (or first available title) plus attribution and a permanent synthetic label when applicable.

Place raster media in `frontend/public/journey-assets/` and reference `/journey-assets/<name>.png` (also jpg/jpeg/webp). Existing canonical product assets can use `/api/assets/products/<name>.png`, placed in the configured `BC_PRODUCT_ASSETS_DIR` with its existing file limits. Remote/data/blob URLs, SVG, traversal and query strings are rejected. The compositor rejects decoded images over 8192 pixels in either dimension. Avoid large media; there is no video/audio asset playback or image upload service. Stop/restart the dev server if needed after adding assets.

Import fetches the canonical product detail. Non-synthetic scenes require at least one verified evidence ID from that product. Synthetic scenes require a synthetic product and retain visible labels; no evidence is invented. Reference validation establishes association, not semantic truth or media licensing: DATA-001 must review every claim, translation and attribution. Manifests remain in route memory, are cleared on product/device/session changes, and must be reimported. There is no catalog migration or automatic fixture loading.

## Reusable interfaces and media ownership

- `JourneyCompositor(source: MediaStream)` owns a 1280×720 canvas, a muted camera video element, a 20 FPS interval and a captured video stream. `select(scene|null, pip=false)` asynchronously decodes local images, clears old imagery before loading, and ignores stale completion. `dispose()` cancels the timer, ends captured tracks, detaches video and drops image/canvas resources. It never stops the caller's original tracks.
- `MediaSession.broadcastVideo()` exposes the composed video stream for muted preview. `scene(scene|null,pip)` delegates composition. Callers must use validated manifests. `prepare()` creates the compositor once; each new peer receives its persistent Canvas video track plus the **original microphone track**. Scene changes paint pixels only: no replaceTrack, new offer, renegotiation, new capture, peer restart or speech control command.
- `useVirtualJourney(controller, productId, local)` supplies manifest/selection/PiP/error state and async `load(File)`/`select(scene|null,pip?)`. Generation guards discard stale imports and image completion. Pass the authoritative session product ID. `JourneyControls` is the ready-to-use bilingual panel.
- `Video` accepts an optional `testId` for distinct broadcast/camera previews. Audio is muted for local previews.

Original camera state remains on `MediaState.local`; microphone mute and video disable keep their existing semantics. Camera disable blacks the camera/PiP region while selected scene media stays visible. SpeechAudio continues consuming the original microphone; no scene code touches STT, subtitle preferences or the speech provider. End, route unmount, device-ended and seller signaling loss use the existing stop path, which now disposes Canvas resources before stopping the original devices. Product snapshots reset immediately to camera and the hook drops the previous manifest. Camera and canvas are stretched to the fixed broadcast size; cropping/layout controls are deferred.

## Session draw protocol

The server owns a single in-memory draw per session, under the existing registry lock. `draw.start` is seller-only; `draw.join` is viewer-only with the current `draw_id`; `draw.close` is seller-only with that ID. `draw.update` carries generated `PrizeDraw` contracts: ID, session ID, open/closed state, participant IDs, nullable winner ID, and `simulated: true`. Identities come from the registered socket, never an entered participant list. Duplicate joins are idempotent. Up to the existing three actual viewers may enter. Leaving before closure removes participation; reconnect uses a fresh peer identity and requires opt-in again. Late/stale joins and unauthorized actions return `draw_*` errors without tearing down media. Closing uses `secrets.choice` over actual retained participants; an empty draw has no winner. Closing again is rejected. Starting after closure replaces the previous result. Late viewers receive the current result; ending the session drops all draw state.

`MediaState.draw`/`drawError`, `MediaSession.draw('start'|'join'|'close')` and `PrizeDrawControls` provide the reusable integration. The result shows ephemeral peer UUIDs, not personal information. This is an explicitly simulated interaction: no payment, real prize, account, gambling or durable ledger.

## TASK-009 / TASK-010 integration

TASK-009 can relocate/re-style `JourneyControls`, broadcast preview and `PrizeDrawControls` without changing session ownership. Keep one `useMedia` controller per route and do not remount it when changing scenes/products or panel layout. Pass authoritative product ID and local capture to the hook; keep preview muted. Preserve visible synthetic, evidence and attribution labels. Do not reconstruct peer connections or acquire devices inside these panels.

TASK-010 can supply reviewed manifests/assets from its content integration layer through the documented validator/hook rather than editing Studio. Retain explicit per-product imports or implement a reviewed registry; never infer cultural stories from product names. Existing live product, chat, purchase and subtitle paths remain independent. Backend draw additions are regenerated in `contracts/schema.json` and `contracts/types.ts` using the README commands. No global styles, navigation, Catalog, Intelligence, Copilot, model code or dependency lockfiles are changed.

## Verification and limits

Run the README backend checks and full Playwright suite. `frontend/tests/virtual-journey.spec.ts` verifies remote decoded pixels, original sender microphone identity, receiver track IDs, one offer, audio RTP energy, genuine subtitles when `SPEECH_REAL=1`, product reset, draw and resource release. `backend/tests/test_prize_draw.py` covers socket roles, duplicate opt-in, stale IDs, passive-viewer exclusion, departure, empty closure and termination. Synthetic images and generated audio do not establish physical device, venue or factual content acceptance.

Local Chrome loopback is the acceptance target. Physical camera/microphone, other browsers, background-tab throttling, LAN/NAT/internet, high-load devices and organizer equipment need separate validation. Canvas composition is browser-native and bounded in dimensions/FPS, but adds CPU work; no adaptive quality or GPU performance claim is made. Authentication and production hosting remain outside this task.
