# TASK-005 — viewer localization and simulated commerce

This layer composes a single canonical catalog product and the accepted original WebRTC media with independent viewer preferences. It does not translate product facts automatically, alter the catalog price, restart speech inference, or perform payments. Chinese/English product presentation and subtitle language are separate choices from currency.

## Monetary semantics

Canonical `Product.price_minor` is a nonnegative integer or null. `currency` remains the accepted full ISO registry for compatibility; the viewer conversion layer deliberately supports only these ordinary retail codes:

| Currency | Minor-unit exponent | Example from integer 1234 |
| --- | --- | --- |
| CNY / USD / RUB / EUR | 2 | CNY 12.34 |
| JPY | 0 | JPY 1,234 |
| KWD | 3 | KWD 1.234 |

Metadata is checked against [SIX ISO 4217 list one](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml), published 2026-09-17, inspected 2026-11-30. Special-purpose fund/metal/testing codes are excluded from viewer selections. Unsupported canonical currencies are preserved and reported explicitly, never assigned a guessed exponent.

Rate input is a **decimal string**, not a JSON float: plain decimal notation, at most 18 fractional places, positive, from 10^-12 through 10^12. It becomes Decimal and then an exact rational Fraction. Even repeating inverse/cross rates avoid intermediate rounding. For a rate path with exact factor F:

`target_minor = HALF_UP(source_minor × quantity × F × 10^target_exponent / 10^source_exponent)`

HALF_UP is exact integer quotient/remainder rounding on nonnegative amounts. Converted unit price uses quantity one; converted total multiplies the **canonical** source price first and rounds only once in the target currency. Therefore quantity three of a rounded USD 1.23 estimate can total USD 3.70, rather than USD 3.69. Both displays are intentional. Quantity is a strict integer 1–99. Server Money outputs contain decimal **strings** for minor units and server-formatted display strings; the browser never performs authoritative monetary arithmetic through JavaScript Number.

`PriceQuote.status` is `canonical`, `estimated`, `unknown_price`, `unavailable_rate`, or `unsupported_currency`. Original unit/total stay distinct from estimated unit/total. Same-currency prices require no rate and have no invented converted value. Unknown price is null, never zero; a genuine zero price remains zero. Estimates are informational and establish neither checkout/settlement price, shipping cost, tax nor customs eligibility.

## Offline rate registry and provenance

One optional JSON snapshot at `backend/data/exchange-rates.json` is sufficient; no new SQLite migration is introduced (schema v2). `BC_RATE_SNAPSHOT_PATH` accepts an alternate absolute file path. With no file the registry is empty. Startup neither fetches nor synthesizes rates. A malformed/oversized stored file fails explicitly instead of substituting data. The registry supports one backend process, matching the in-memory media architecture.

Canonical `ExchangeRateSnapshot` fields:

- `id`: stable UUID identifying this exact snapshot.
- `shared_base_currency`: explicit shared base used by all pairs.
- `effective_at`, `retrieved_at`: timezone-aware ISO timestamps; effective ≤ retrieved ≤ current time. For date-only CBR publications the preparer records midnight Moscow time on the effective date, not an invented publication instant.
- `source_title`, `source_reference`: nonblank bounded text referencing the actual source.
- `synthetic`: required strict boolean.
- `verification_status`: `unverified` (default), `verified`, `rejected`.
- `verification_notes`: manual review notes, required for verified snapshots, maximum 4,000 characters.
- `rates`: 1–32 unique base/quote/rate entries, each involving the declared shared base. Self-pairs and duplicate unordered pairs, including inverse duplicates, are rejected.

Each rate means **quote major units per one base major unit**. The CBR preparer normalizes source nominal quantities (e.g. 100 JPY), preserving exact decimal values. Use direct pairs, their exact inverse, or at most two legs through the explicit shared base. No arbitrary multi-hop graph, mixed snapshots or intermediate rounding. All legs share effective/retrieval/source metadata; response `RateUse` records every used pair and inverse direction.

Only verified snapshots can produce estimates. A synthetic snapshot can price only synthetic products and remains visibly labeled; it cannot price a non-synthetic product. Verification is a local manual assertion, not authentication or independent source certification. Unverified/rejected/missing routes return unavailable. A currency selector does not imply a rate exists.

Stale means **strictly more than 72 hours after effective time**, independent of retrieval time. Stale estimates remain available with a visible warning. Even a fresh dated reference is never described as real-time. The original source amount remains visible in every successful projection.

## API and import workflow

| Method / path | Behavior |
| --- | --- |
| GET `/api/localization/currencies` | Supported retail metadata and source |
| GET `/api/localization/exchange-rates` | Current snapshot or null |
| POST `/api/imports/exchange-rates` | Validated atomic replacement; returns imported snapshot |
| GET `/api/localization/products/{id}?currency=USD&language=en&quantity=3` | Canonical ProductDetail, localized text/fallback flags, optional local image and price quote |
| GET `/api/assets/products/{name}` | Restricted preplaced raster product image or 404 |

Imports validate before writes, fsync a same-directory temporary file and atomically replace the snapshot; failure keeps previous file/in-memory state. Same ID + identical body is idempotent; same ID + different body or an older effective-date replacement returns 409. Invalid schema/rates return 422. An operator can deliberately replace with a new snapshot ID at the same or newer effective time. There is no polling, scheduled refresh, automatic trust promotion or persistent historical rate archive.

Preparation is explicit and needs network only when `--input` is omitted:

```sh
uv run --project backend python scripts/prepare_cbr_snapshot.py --output /private/tmp/borderless-rates.json
# Inspect source/title/date/values/nominal quantities before marking verified.
# You can instead prepare from inspected official XML:
uv run --project backend python scripts/prepare_cbr_snapshot.py --input /private/tmp/cbr-daily.xml --output /private/tmp/borderless-reviewed-rates.json --verification-notes 'Your actual source/date/value review notes'
curl --fail-with-body -H 'Content-Type: application/json' --data-binary @/private/tmp/borderless-reviewed-rates.json http://127.0.0.1:8000/api/imports/exchange-rates
```

The script writes an **unverified** file unless verification notes are explicitly provided. It never imports into the running app. API schemas are in `/docs` and generated contracts. Do not copy automated synthetic fixtures into normal application data.

## Genuine source check versus test rates

The inspected [Bank of Russia daily table](https://www.cbr.ru/eng/currency_base/daily/) and [dated official XML](https://www.cbr.ru/scripts/XML_daily.asp?date_req=28/11/2026) were effective **2026-11-28**. They quote foreign currencies against RUB without a commitment to transact at those values. Inspected values: USD 1 → RUB 82.2732; EUR 1 → RUB 90.2948; CNY 1 → RUB 12.3270; JPY 100 → RUB 51.6337 (normalized per JPY: 0.516337). KWD was not present. These dated observations are not a real-time feed.

A separate temporary-database probe compares normalized decimal rates/date against the downloaded source XML, imports through HTTP, obtains quotes and restarts the app to verify persistence:

```sh
uv run --project backend python scripts/verify_exchange_snapshot.py --snapshot /private/tmp/borderless-reviewed-rates.json --source-xml /private/tmp/cbr-daily.xml
```

It creates a **synthetic test product** only inside a temporary directory and deletes that database afterward. No actual product/market price is claimed. See the implementation report for this run's exact paths/results and source hash. Deterministic tests instead use `backend/tests/fixtures/synthetic-rates.json`, clearly marked synthetic, stale and test-only. Browser tests isolate both registry and SQLite paths under temporary directories.

## Viewer composition and local assets

`ViewerPreference` extends the canonical contract with retail `currency`, `display_language` (`zh-CN`/`en`) and `revision`. Existing subtitle selection/visibility uses its accepted independent `SubtitlePreference` revision checks. `viewer.preference` validates socket-bound viewer ID and increasing revision; acknowledgement is private to that viewer. It cannot override the actual speech preference. Reconnect restores both local preference sets for a new peer. A page reload/new route starts defaults; persistent cross-page preference storage is not implemented.

Each active product fetch is keyed by canonical product ID, display language, currency and quantity, with AbortController cancellation plus response-key checks. Currency/display changes send no speech control/preference and create no PCs; product changes do not alter source tracks. No timers poll the product/rate API. Canonical product edits or rate imports do not push refreshes by themselves: change a selector/quantity or reload to refresh an unchanged product. Purchases still recompute and reject changed tokens.

Names/descriptions use exact manually supplied language-map entries. Missing entries visibly fall back to original text; the original language is **unknown** unless supplied elsewhere, not inferred. Missing description/origin/packaging/quantity/characteristics remain unknown. Original characteristics and manual compliance statuses retain their meaning. Speech transcripts/translations never update verified product facts.

Optional images must be manually placed under `backend/assets/products/` (or absolute `BC_PRODUCT_ASSETS_DIR`) and referenced as `/api/assets/products/<name>.png|jpg|jpeg|webp`. Endpoint validation restricts filenames, resolved path containment, 5 MB size and matching raster signatures; missing/invalid files yield 404 and are omitted from the card. No remote image fetching, upload endpoint, SVG or identity-document ingestion. Keep assets free of personal documents; product assets directory is not created or populated automatically.

Live remains Chinese-first with English support and prominent real video/subtitles/product prices. Original connectivity diagnostics remain available in a collapsible section, open by default when not joined to preserve accepted ping/pong behavior.

## Simulated purchase protocol

A connected viewer sends typed `commerce.purchase` with request UUID, active product UUID, strict quantity 1–99, its chosen currency, canonical product revision hash and rate snapshot ID from the quote. Seller/viewer role and session identity are bound to the registered socket. Forged identity, inactive product, ended session, stale revision/snapshot, invalid quantity, unavailable canonical price or unsupported canonical currency is rejected. Missing converted estimate does not prohibit a simulation against a known original amount; no invented estimate is supplied.

The server reloads canonical product information and recomputes totals. It returns `commerce.receipt` only to that session's seller and requesting viewer, containing `simulation: true`, `payment_occurred: false`, server-bound identities, timestamp and exact original/estimated quote. No real order, buyer personal data, checkout credential, payment call or sales aggregate exists.

Exact request-ID replay is idempotent while that product and viewer currency remain active; it resends only the buyer receipt, without notifying the seller twice. Conflicting reuse/another viewer is rejected. A maximum of **50** requests is retained per session; new requests beyond that fail visibly, rather than growing memory or evicting idempotency entries. Seller UI shows at most five recent **simulation** notifications. Viewer pending action is disabled, times out after five seconds, and ignores stale/mismatched receipt identities. Product/locale changes, reconnect and termination clear pending/visible buyer state. Session termination clears the entire ledger.

This is local session isolation, not production authentication or durable checkout. Refresh the quote after a changed-token error. Optional multilingual chat, Russian model expansion and prize draw were assessed as additional protocol/provider scope and deferred; none is represented as working. Physical hardware and competition acceptance remain separate risks.
