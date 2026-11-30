# DATA-001 — WILD Coffee candidate package

**Draft for review. No normal-database import is authorized or has been performed.** Source completeness and organizer/product eligibility remain unconfirmed. Approving this package for import would not verify its facts or obtain organizer approval.

- External reference: **BC-ETH-COFFEE-001**
- Stable product UUID: **6874fa3d-4a83-5c04-99b5-76433e885175**
- Supplied names: **Yirgacheffe Arabica Ground Coffee / 耶加雪菲阿拉比卡咖啡粉**
- Canonical reference price: **14871 CNY minor units → CNY 148.71**.
- Separate reported promotion: **13731 CNY minor units → CNY 137.31, new customers only**; no validity window or additional conditions are known.
- Exact-product review records supplied/imported: **0**. The **15 comparable reviews analyzed** is a reported prior research count; no original review records or analysis output were supplied here. It is not a representative market sample.

Only the preliminary record supplied in the DATA-001 request is available. The JD screenshot, exact listing, labels, actual reviews and cultural source materials were not supplied. No external fact-checking, marketplace scraping, primary evidence, source URL or image has been invented.

## Files and their destinations

| File | Purpose / compatibility |
| --- | --- |
| [package-manifest.json](package-manifest.json) | Draft/approval status, stable identity, provenance, missing sources and ordered API plan; **not an API body** |
| [imports/products.create.json](imports/products.create.json) | One canonical `Product` in the existing product-import JSON array; starts with empty evidence IDs |
| [imports/evidence.preliminary.json](imports/evidence.preliminary.json) | Seven canonical `ProductEvidence` notes, all **unverified**, citing the actual supplied-record transcript; **not seven independent or primary sources** |
| [imports/product.linked.put.json](imports/product.linked.put.json) | Full canonical Product replacement body attaching those notes after successful imports |
| [imports/culture.put.json](imports/culture.put.json) | Canonical `CulturalKnowledge`, all content/country/region unknown, no evidence asserted |
| [imports/compliance.put.json](imports/compliance.put.json) | Canonical `ProductCompliance`, all four statuses `unknown` |
| [promotion.json](promotion.json) | Conditional promotion and price provenance/unknowns, separate from canonical price; **not an API body** |
| [category-research/comparable-reviews.json](category-research/comparable-reviews.json) | Separate category-level research metadata, empty actual records/results; **not an exact-product Review import or an API body** |
| [virtual-journey-slots.json](virtual-journey-slots.json) | Geography/origin/production/culture planning slots, blocked pending sources; no narrative or media; **not an API body** |
| [source/preliminary-record.md](source/preliminary-record.md) | Transcript of the supplied preliminary record, the only actual provenance source currently available |
| [MISSING-SOURCES.md](MISSING-SOURCES.md) | Concise material request list |
| [validate.py](validate.py) | Read-only canonical-contract and package-invariant validator; no server, database or network |

Files outside `imports/` are package documentation/metadata, not new application contracts. Do not send every JSON file to a generic importer. No core application, shared contracts, dependencies, SQLite schema or TASK-007/009 development files were changed.

## Mapping to the actual TASK-002 / TASK-005 contracts

Inspected `backend/app/schemas.py`, `app/catalog/router.py`, `app/catalog/repository.py`, `app/localization/money.py`, and the existing data/localization guides at baseline `58a0ca2`.

| Preliminary information | Representation and trust boundary |
| --- | --- |
| External reference | `Product.characteristics.external_reference`. The current Product forbids an extra top-level `external_reference`; manifest retains the UUID mapping. UUIDv5 uses the package's fixed recorded namespace and this exact external reference. Do not regenerate IDs on retries. |
| Supplied names, brand, category | Names copied exactly to primary/localized names; brand `WILD Coffee`, category `roasted coffee`; description/record-status label explicitly marks the candidate preliminary and unverified. Names are not certifications of species/origin. |
| Ethiopia / Yirgacheffe | Canonical country/region stay **null** because the model has no per-field verification flag. Both claims remain verbatim in labeled characteristics, source transcript and unverified origin note. No geography, origin or batch link is independently confirmed. |
| Fresh Agro Industry PLC | Retained as the **reported brand company** in characteristics/source note. Canonical `manufacturer` stays **null**: a brand company is not automatically the manufacturer or batch producer. |
| Arabica / medium / ground / 250 g / 24 months | Retained as claimed/reported characteristics; quantity explicitly says reported 250 g net weight, unverified. Packaging container, manufacturer dates, expiry date, storage conditions and usage instructions remain unknown. No best-before date is calculated from shelf life. |
| CNY 148.71 | Exactly integer `price_minor: 14871`, currency `CNY`. Context says reported JD screenshot observation on 2026-11-30, not a verified current seller offer or settlement price. |
| CNY 137.31, new customers only | Separate `promotion.json`: `promotional_price_minor: 13731`, exact eligibility condition, validity/additional conditions null, not automatically applied. A descriptive pointer is retained in characteristics. TASK-005 has no promotion/eligibility engine; simulation/localization still uses **14871**, never silently substitutes 13731. |
| Candidate HS 09012100 / potentially 0% | Retained as an **unverified proposal**, with HS as a string preserving its leading zero. No classification or legal determination is made. `zero_tariff_status`, `eligibility_status`, `customs_status` and `organizer_approval_status` all remain **unknown**, not pending/approved/eligible. |
| JD source / 2026-11-30 | Retained as reported platform/observation date. No listing URL or screenshot path is invented. Evidence references the real local preliminary-record file, type `other`; retrieval dates are **null** because independently established source retrieval is unknown. Observation is not a promotion start date. |
| Real candidate versus verified information | `synthetic: false` means supplied research about a purported real candidate, not generated fixture data. It does **not** mean authentic, verified, approved or eligible. All evidence remains unverified; legacy `verified_facts` is empty. |
| Reviews / culture | No Review rows/CSV are created. Comparable research is isolated outside the product-scoped Review/Intelligence API. Culture remains null; Virtual Journey is a blocked planning document with supplied claims only, no cultural storytelling or images. |

The seven evidence notes establish only **what the supplied record says**. They do not stand in for a received JD screenshot, a manufacturer document, a verified tariff source or actual reviews. The current Copilot excludes these unverified notes from factual answer suggestions. Approval to import the draft must not promote them to `verified`.

## Validation performed — read only

From the repository root, using the existing backend environment:

```sh
backend/.venv/bin/python product-packages/BC-ETH-COFFEE-001/validate.py
backend/.venv/bin/python scripts/export_contracts.py --check
```

Observed: canonical Product/ProductEvidence/CulturalKnowledge/ProductCompliance validation and **29 package checks passed**; Product UUID and same-product evidence relationships are consistent; formatting is **CNY 148.71**; a pure in-memory USD quote without a rate is unavailable, not zero. No API requests, application startup, database initialization, model inference or network access were used. No HTTP import or browser flow has been run for this package, and no such check is claimed. Core app regressions were not rerun for these isolated data/document files.

The validator does not verify facts or prove source authenticity. It uses actual canonical models and pure monetary functions rather than duplicate schemas. Keep the existing dependency environment; no sync/install or core modification is required.

## Import workflow — only after explicit package approval

**Do not execute the commands below now.** First review missing sources and obtain explicit approval for this exact package/version and intended local database. Keep all unresolved statuses unknown. If a disposable staging import is desired, configure a separate SQLite path and empty rate registry deliberately; even a staging API import has not been performed by this task.

1. Start the existing local backend/frontend using the repository README. Record the intended `BC_DB_PATH`; if modifying a nonempty store, make a private local backup while stopped. No credentials or identity documents belong in this package.
2. Validate the files above. GET the stable UUID before creating it. **Only a 404 permits the fresh-create workflow below.** If it exists, stop and compare current product/evidence/review state; do not overwrite or mint a replacement UUID to bypass duplicate detection.
3. For an approved **fresh** import, execute the five writes sequentially, checking each response before proceeding. The API already supports these operations; no new importer or schema extension is required.

```sh
# AFTER EXPLICIT APPROVAL ONLY. Run from repository root.
PACKAGE_DIR="product-packages/BC-ETH-COFFEE-001"
API_BASE="http://127.0.0.1:8000"
PRODUCT_ID="6874fa3d-4a83-5c04-99b5-76433e885175"

# Preflight: inspect status/body; expect 404 for a genuinely new candidate.
curl --silent --show-error --include "$API_BASE/api/products/$PRODUCT_ID"

# Step 1: expect HTTP 201, imported: 1.
curl --fail-with-body -H 'Content-Type: application/json' --data-binary "@$PACKAGE_DIR/imports/products.create.json" "$API_BASE/api/imports/products"

# Step 2: expect HTTP 201, imported: 7, all unverified preliminary notes.
curl --fail-with-body -H 'Content-Type: application/json' --data-binary "@$PACKAGE_DIR/imports/evidence.preliminary.json" "$API_BASE/api/imports/evidence"

# Step 3: attach the seven existing same-product references; expect HTTP 200.
curl --fail-with-body -X PUT -H 'Content-Type: application/json' --data-binary "@$PACKAGE_DIR/imports/product.linked.put.json" "$API_BASE/api/products/$PRODUCT_ID"

# Step 4: explicit unknown culture record; expect HTTP 200.
curl --fail-with-body -X PUT -H 'Content-Type: application/json' --data-binary "@$PACKAGE_DIR/imports/culture.put.json" "$API_BASE/api/products/$PRODUCT_ID/culture"

# Step 5: explicit all-unknown compliance; expect HTTP 200.
curl --fail-with-body -X PUT -H 'Content-Type: application/json' --data-binary "@$PACKAGE_DIR/imports/compliance.put.json" "$API_BASE/api/products/$PRODUCT_ID/compliance"

# Read-back only after successful approved writes.
curl --fail-with-body "$API_BASE/api/products/$PRODUCT_ID"
curl --fail-with-body "$API_BASE/api/products/$PRODUCT_ID/reviews"
curl --fail-with-body "$API_BASE/api/localization/products/$PRODUCT_ID?currency=CNY&language=zh-CN&quantity=1"
```

Do not paste/run the whole block unattended: a failing curl does not stop later independent shell commands. Check each result. Product/evidence imports are individually batch-atomic and insert-only; **the five-request workflow is not one transaction**. Duplicate IDs return 409 with no batch inserts. If interrupted, inspect read-back state, preserve IDs and resume deliberately; do not treat duplicate errors as automatic success. Product/culture/compliance PUT replaces their full bodies, so these frozen PUT files are appropriate only for this approved fresh package, not for overwriting later edits or newly verified statuses.

Expected approved-import read-back: reference price 14871/CNY, exact `review_count: 0`, seven unverified preliminary notes, null origin/manufacturer/cultural content, and all four compliance statuses unknown. No promotional price is applied and no comparable reviews appear. No rate import is included; nonsynthetic products cannot use synthetic test rates for estimates. If no eligible real rate is available, converted estimates remain unavailable.

## Completing the package later

See [MISSING-SOURCES.md](MISSING-SOURCES.md). Save actual supplied/verified materials with truthful local references or exact URLs, retrieval dates and rights information. Do not create placeholder evidence URLs or claim screenshots were received. Existing evidence is append-only: add new evidence IDs for actual primary materials/corrections, retaining these preliminary notes as history. Only after manual verification and applicability checks should approved product fields/references be updated. Import approval alone is not factual verification or organizer clearance.

Comparable review text must remain category-level unless source SKU identity proves it is the exact candidate; do not assign the candidate UUID merely to make the current product-scoped Intelligence route analyze the 15 comparables. A future category research workflow needs a separately reviewed integration, not a surrogate product or architecture change here. Virtual Journey slots stay unpublished until sourced narrative/geography/production/cultural material is available and reviewed.
