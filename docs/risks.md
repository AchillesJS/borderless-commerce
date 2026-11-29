# Risks and demonstration readiness

Competition constraints below come from the user's supplied contest summary; the original contest document was not available in this workspace. Do not infer additional organizer rules or claim approval.

| Risk | Impact and next action |
| --- | --- |
| Registration/submission: November 30, 2026 at noon | Treat as a hard cutoff. Confirm the organizer's timezone, required forms, deliverables, and submission receipt. Asia/Shanghai is the working timezone for planning; exact contest timezone is unverified. Freeze a known-working demonstration before submission. |
| Onsite event: December 4, 2026 | Rehearse from a clean startup, bring required submission materials and an allowed fallback recording, and preserve the working lockfiles. |
| Chinese presentation and defense | Chinese-first UI labels support preparation but do not satisfy presentation requirements. Prepare a Chinese script, architecture explanation, limitations, and Q&A; rehearse within the organizer's allotted time. |
| Organizer-provided equipment and onsite software approval | Confirm permitted OS, installation/admin rights, runtimes, browser, camera/audio devices, network policy, display resolution, and explicit software approval. Do not assume personal Mac software or equipment is allowed. Obtain approval and rehearse on equivalent equipment. |
| First-time downloads / restricted venue network | Dependencies and Chromium need internet once. Preinstall approved dependencies; test cold startup offline after installation. A lockfile does not bundle dependencies. |
| Foundation scope versus perceived AI capability | Studio/Live support bounded local WebRTC and explicitly enabled TASK-004 speech translation; Intelligence/Copilot AI and virtual scenes remain unimplemented. Describe only tested media, connectivity and storage. No fabricated market insights or product claims. |
| WebRTC readiness | Same-machine Chrome WebRTC uses host ICE candidates only. LAN/NAT/internet, organizer hardware, browser/OS permissions and other browsers remain unverified; no STUN/TURN/SFU is provided. |
| SQLite and local storage | Good for one local demo. No multi-host writes, online migration system, backups, or privacy lifecycle. Product document table is empty by default. Plan migration and backup before real data. |
| Public exposure | No authentication, authorization, rate limits, multi-tenant isolation, or production hosting hardening. Servers bind to loopback. Evaluate these before any public deployment. |
| Contract semantics | Generated TS types do not validate browser runtime data. Product currency codes use the TASK-002 offline snapshot; language tags, exchange rates and real source authenticity are not established by types; evidence fields do not prove product truth. |
| Dependency changes | Use frozen installs and the checked-in lockfiles. Verify updates deliberately. Record any test warnings in the report. |

No remote repository or site publication is part of this task.

## TASK-002 data risks

- Evidence verification and entered approvals remain manual assertions with supporting notes, not automated authenticity checks or evidence that organizer approval was obtained. Product-origin fields never imply tariff eligibility.
- Synthetic badges and unverified statuses must remain visible in demonstrations. All shipped product/evidence/review examples are test-only synthetic fixtures; no real products, prices, market reviews or cultural origin claims are supplied.
- Preserve source-stable UUIDs to prevent repeat imports. Different UUIDs for the same review are not semantically deduplicated. Imports reject duplicates atomically rather than silently skipping rows.
- Back up the local SQLite database before automatic v1→v2 upgrade; do not run TASK-001 against v2. Migration preserves raw product documents. Manually altered/invalid legacy JSON or historical unsupported currency codes may need correction before current-model catalog reads; startup does not invent replacements or delete originals.
- Media/source references are only text identifiers. No asset upload, archival, URL validation/fetching, file copying, or identity-document ingestion is provided. Do not store passport/visa documents in the repository or attach them as product references.
- Currency codes use an offline ISO 4217 snapshot and require deliberate maintenance. Prices remain canonical minor-unit integers. TASK-005 adds a separately maintained six-currency retail exponent subset and informational conversion estimates; see its risks below.
- Culture/compliance/product replacements have no historical audit log. Evidence/reviews are append-only through the API; external SQL edits can bypass application relationship checks. Manually reassess compliance when product facts or applicable rules change.
- At the TASK-002 milestone the catalog was read-only and media was deferred. TASK-003 below adds live media; authoring/imports remain in the local API. At that milestone AI/translation were deferred; TASK-004 below adds only speech translation, with other AI and deployment still out of scope.


## TASK-003 audiovisual risks

- One seller encodes/uploads separately for up to three viewers. More viewers are rejected; no scalability or internet-broadcast claim. Loopback does not establish LAN/NAT behavior, and a copied localhost link is local to the computer opening it.
- Capture requires a secure browser context, camera and microphone availability, and browser/macOS permission. Synthetic test video and sine-wave audio verify transport, not physical device/lighting/audio quality. The report distinguishes the host hardware probe.
- A seller signaling failure or route change deliberately ends capture/session. Viewers reconnect at most three times; backend restart loses session IDs. Use one Uvicorn worker without reload during a demo. Verify approved equipment and network topology in advance.
- Audio playback may require a viewer gesture. Mute the local preview and use headphones; live speakers can feed back into the seller microphone. Disabling camera sends a disabled track; End releases the device.
- In-memory roles and UUIDs provide local isolation, not authentication. Do not expose the app publicly or attach personal identity documents. No software/AI-development approval, independent creation eligibility or organizer equipment compatibility has been obtained or established by this implementation.
- TASK-003 implemented no speech processing; TASK-004 below adds explicit local recognition/translation/subtitles. No hidden processing, TTS or recording/upload is present. Optional MediaRecorder support does not prove competition MP4 compliance; conversion/approved-tool and Chinese commercial presentation requirements need separate preparation.


## TASK-004 speech risks and limits

- English recognition and Simplified Chinese translation are real local inference, but errors, noise, accents, and cut boundaries can alter meaning. The prototype is not professional human translation or a product-verification system. Original recognized speech remains available; numerical/currency/name guards reject some errors but cannot prove all factual meaning. Conservative guards can reject otherwise acceptable translations.
- The original OPUS archive includes CC BY 4.0 while its Hugging Face card lists Apache 2.0. Preserve archive notices, attribution and conversion disclosure; do not assume the card removes archive obligations. No claim of organizer acceptance or legal/competition clearance is made.
- CPU segmented inference meets measured targets for a short generated fixture on this host, not all devices or noisy venues. RMS activity detection is not a learned speech/noise classifier; pause after enabling or unmuting. Maximum-duration splits can repeat a boundary word. Russian, Chinese source and partial transcripts remain deferred.
- Install optional dependencies/weights explicitly and test offline before the event. Model setup needs network, disk and temporary conversion memory; normal runtime does not. Weights/audio/caches stay outside Git. No microphone audio is transmitted to an external service.
- Audio ingestion is bound to the active seller's private capability, but the rest of the local MVP remains unauthenticated. Do not expose publicly. Language/generation checks and cancellation protect sessions, but a running native model call may finish locally after mute/end; late output is suppressed and no recording is saved.
- Model/transport overload degrades speech visibly while preserving WebRTC and product controls. Queue limits deliberately drop finalized segments or stop a backed-up adapter; they do not guarantee lossless recognition under overload. Start again only after resolving the error.
- Physical camera/microphone acceptance remains pending after macOS system denial in TASK-003. Generated test speech proves inference/media integration only. Chinese subtitles do not establish a Chinese commercial presentation/defense, independent creation eligibility, organizer equipment compatibility, AI translation acceptance or AI-assisted-development approval.

## TASK-005 localization and simulation risks

- A validated schema/source URL/manual verification note is not proof of source authenticity. Review the actual dated official table and nominal units before marking a snapshot verified. Imports are local, unauthenticated and never automatically updated. One latest snapshot is retained, without historical audit storage; keep private source evidence/backups as needed.
- CBR reference rates are dated official references, not executable quotes or a real-time market feed. The strict older-than-72-hour warning uses effective time, not retrieval time. A non-stale snapshot still is not real-time. Stale estimates remain explicitly warned; missing/unverified/rejected rates remain unavailable. No financial settlement, tax, shipping or customs determination follows from conversion.
- Only CNY/USD/RUB/EUR/JPY/KWD have retail metadata here; KWD has no rate in the verified CBR snapshot. The canonical catalog's wider ISO code list does not imply all codes are supported for retail conversion. Rates/exponents require deliberate maintenance; no arbitrary multi-hop search.
- Product localizations are manually supplied facts with visible original-language fallback, never speech-generated verified evidence. A non-synthetic flag does not certify authenticity. Original characteristics/compliance stay unchanged; origin does not establish zero-tariff eligibility. No actual organizer-approved product range has been established.
- Simulated purchase receipts are ephemeral private notifications, never real sales, orders or payments. At most 50 per session; restart/end clears the ledger. Product/rate tokens guard stale quotes but this is not production checkout or inventory reservation. No buyer personal data or payment credentials are collected. Demonstrations must keep simulation labels visible.
- Physical camera/microphone and organizer equipment acceptance remain pending. Team participation and language roles need confirmation. AI-assisted development/presentation and independent-creation eligibility require organizer clarification. Chinese subtitles alone do not establish Chinese commercial presentation/defense compliance. Do not store identity, passport or visa documents in the repository or product assets.
- Two-viewer synthetic-media/generated-speech observations do not establish venue-network performance or professional translation quality. Existing ASR/translation guards can reject a segment; no invented replacement is emitted. Chat, Russian translation and prize draw remain deferred. No public hosting, remote publication or TASK-006 implementation.
