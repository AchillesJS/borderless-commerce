# Risks and demonstration readiness

Competition constraints below come from the user's supplied contest summary; the original contest document was not available in this workspace. Do not infer additional organizer rules or claim approval.

| Risk | Impact and next action |
| --- | --- |
| Registration/submission: November 30, 2026 at noon | Treat as a hard cutoff. Confirm the organizer's timezone, required forms, deliverables, and submission receipt. Asia/Shanghai is the working timezone for planning; exact contest timezone is unverified. Freeze a known-working demonstration before submission. |
| Onsite event: December 4, 2026 | Rehearse from a clean startup, bring required submission materials and an allowed fallback recording, and preserve the working lockfiles. |
| Chinese presentation and defense | Chinese-first UI labels support preparation but do not satisfy presentation requirements. Prepare a Chinese script, architecture explanation, limitations, and Q&A; rehearse within the organizer's allotted time. |
| Organizer-provided equipment and onsite software approval | Confirm permitted OS, installation/admin rights, runtimes, browser, camera/audio devices, network policy, display resolution, and explicit software approval. Do not assume personal Mac software or equipment is allowed. Obtain approval and rehearse on equivalent equipment. |
| First-time downloads / restricted venue network | Dependencies and Chromium need internet once. Preinstall approved dependencies; test cold startup offline after installation. A lockfile does not bundle dependencies. |
| Foundation scope versus perceived AI capability | The four screens are scaffolding. No analytics, virtual studio, translation, grounded AI advice, or video broadcast works yet. Describe only implemented connectivity and storage. No fabricated market insights or product claims. |
| WebRTC readiness | Media transport is a documented extension boundary only. Camera capture, signaling, NAT traversal, HTTPS, codecs, and scaling are untested and unimplemented. |
| SQLite and local storage | Good for one local demo. No multi-host writes, online migration system, backups, or privacy lifecycle. Product document table is empty by default. Plan migration and backup before real data. |
| Public exposure | No authentication, authorization, rate limits, multi-tenant isolation, or production hosting hardening. Servers bind to loopback. Evaluate these before any public deployment. |
| Contract semantics | Generated TS types do not validate browser runtime data. Currency/language shape checks do not verify real codes or conversion rates; evidence fields do not prove product truth. |
| Dependency changes | Use frozen installs and the checked-in lockfiles. Verify updates deliberately. Record any test warnings in the report. |

No remote repository or site publication is part of this task.

## TASK-002 data risks

- Evidence verification and entered approvals remain manual assertions with supporting notes, not automated authenticity checks or evidence that organizer approval was obtained. Product-origin fields never imply tariff eligibility.
- Synthetic badges and unverified statuses must remain visible in demonstrations. All shipped product/evidence/review examples are test-only synthetic fixtures; no real products, prices, market reviews or cultural origin claims are supplied.
- Preserve source-stable UUIDs to prevent repeat imports. Different UUIDs for the same review are not semantically deduplicated. Imports reject duplicates atomically rather than silently skipping rows.
- Back up the local SQLite database before automatic v1→v2 upgrade; do not run TASK-001 against v2. Migration preserves raw product documents. Manually altered/invalid legacy JSON or historical unsupported currency codes may need correction before current-model catalog reads; startup does not invent replacements or delete originals.
- Media/source references are only text identifiers. No asset upload, archival, URL validation/fetching, file copying, or identity-document ingestion is provided. Do not store passport/visa documents in the repository or attach them as product references.
- Currency codes use an offline ISO 4217 snapshot and require deliberate maintenance. Prices remain minor-unit integers; no conversions or currency-specific presentation claims are made.
- Culture/compliance/product replacements have no historical audit log. Evidence/reviews are append-only through the API; external SQL edits can bypass application relationship checks. Manually reassess compliance when product facts or applicable rules change.
- Catalog is read-only; use the local API to author/import. No TASK-003, AI, translation, sentiment analysis, streaming media or deployment work is included.
