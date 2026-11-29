# Product knowledge and data API — TASK-002

The local API is served by the same FastAPI process and forwarded by the existing Vite `/api` proxy. Interactive request models are available at `http://127.0.0.1:8000/docs`. All IDs are caller-supplied stable UUIDs; clients must reuse them for retry/duplicate detection. No external sources are fetched or scraped. No default data is installed.

## Canonical records

| Model | Fields and unknown values |
| --- | --- |
| Product | Required `id`, primary `name`, strict boolean `synthetic`. Optional `description`; language→text maps `localized_names`, `localized_descriptions`, `usage_instructions`; nullable `country_of_origin`, `region_of_origin`, `category`, `manufacturer`, `brand`, `packaging`, `quantity`; nullable integer `price_minor` and `currency`; string map `characteristics`; string reference list `media_assets`; UUID list `evidence_ids`. Unknown maps/lists are empty; other unknown facts are null. Primary name is retained alongside localizations for compatibility. Quantity/packaging are descriptive strings, not fabricated numeric measurements. |
| ProductEvidence | Required `id`, `product_id`, `source_type` (`web`, `document`, `manufacturer`, `organizer`, `other`), `source_title`, `source_reference` (URL or local identifier), `factual_statement`, nullable `retrieval_date` (ISO date or explicit null), strict boolean `synthetic`. `verification_status` defaults to `unverified`; `verified`/`rejected` require nonblank `verification_notes`. No source is verified by the software. |
| CulturalKnowledge | `product_id`; nullable `country`, `region`, `cultural_context`, `origin_story`, `production_process`; same-product `evidence_ids`. One record per product. It inherits the product's synthetic context; cultural statements are not independently verified by their presence. |
| ProductCompliance | `product_id`; `eligibility_status` and `zero_tariff_status`: `unknown`, `eligible`, `ineligible`; `organizer_approval_status`: `unknown`, `pending`, `approved`, `rejected`; `customs_status`: `unknown`, `compliant`, `noncompliant`; `evidence_ids`; nullable `verification_notes`. All statuses default to `unknown`. Any decided status requires notes and all referenced evidence to be manually marked verified. This stores entered decisions; it does not validate legal applicability or obtain organizer approval. |
| Review | Required `id`, `product_id`, original `text`, `language`, `source`, strict boolean `synthetic`. Nullable optional `publication_date` (ISO date), `rating` (integer 1–5). Text, language and source references are preserved without translation or normalization. |

Product `verified_facts` and `evidence_sources` remain for TASK-001 compatibility. Their names are historical; they never create verified evidence or compliance approval. Existing raw product documents are preserved exactly during migration. Optional added fields are supplied on read, without inventing real facts.

Known prices must be nonnegative integer minor units and include a currency. Floats, booleans, lowercase codes and invented codes such as `ZZZ` are rejected. Unknown price is null; currency may be known independently. Codes are an offline 178-code snapshot from [SIX ISO 4217 list one](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml), publication 2026-09-17, retrieved 2026-11-30. The list includes official special-purpose/fund/metal codes; acceptance of a code does not make it suitable for a particular product. TASK-005 adds a separate [retail metadata/rate layer](localization.md) for viewer estimates; original Product currency validation remains unchanged, while ViewerPreference uses an explicit six-currency retail subset. No tariff rules are inferred.

## Endpoints

| Method and path | Behavior |
| --- | --- |
| `GET /api/products?limit=100&offset=0` | UUID-ordered summary array: `{product, compliance, review_count}`. Limit 1–500; offset ≥0. Catalog UI pages by 100. |
| `POST /api/products` | Product body → Product, HTTP 201. No auto-generated business facts or IDs. |
| `GET /api/products/{id}` | `{product, compliance, review_count, evidence, culture}`. All evidence associated by product ID is included, even if not selected in a narrower `evidence_ids` list. |
| `PUT /api/products/{id}` | Full Product body → Product. Missing optional fields reset to defaults: GET the detail's `product`, edit it, then PUT to preserve other values. ID and synthetic label cannot change. |
| `GET /api/products/{id}/evidence` | All associated evidence records with provenance and verification status. |
| `GET /api/products/{id}/culture` | Saved record or explicit empty/null defaults. |
| `PUT /api/products/{id}/culture` | Full CulturalKnowledge body, create or replace. |
| `GET /api/products/{id}/compliance` | Saved record or all-unknown defaults. |
| `PUT /api/products/{id}/compliance` | Full ProductCompliance body, create or replace. No country-based inference. |
| `GET /api/products/{id}/reviews` | Original reviews, stable insertion order. |
| `POST /api/imports/products` | Nonempty JSON array of Products, up to 1000. |
| `POST /api/imports/evidence` | Nonempty JSON array of ProductEvidence, up to 1000. |
| `POST /api/imports/reviews` | UTF-8 CSV body, up to 1000 rows and 2 MB, `Content-Type: text/csv`. |

Successful imports return HTTP 201 and `{imported: <count>, ids: [<UUIDs>]}`. HTTP 404 means no such product; 409 means duplicate ID; 413 means CSV size/row limit; 422 means malformed content, fields, IDs or relationships. Domain errors use `detail.code` and `detail.message`; FastAPI field errors use its normal `detail` array. Failure never reports imported rows as successful.

## Import workflow and atomicity

1. Prepare factual product records from your own sources outside this repository. Mark only genuine records `synthetic: false`. Do not put identity documents or credentials in payloads or repository files.
2. Import/create products with empty `evidence_ids` first. Evidence needs an existing product, so references cannot be attached before the product exists.
3. Import evidence with explicit source, factual statement, retrieval date or null, and synthetic label. Omitted verification status stays unverified. Verification is a manual responsibility; nondefault status requires notes.
4. PUT product/culture/compliance with evidence IDs after importing evidence. Each reference must exist, be unique and belong to the same product. Unverified/rejected evidence cannot support decided compliance statuses. A synthetic source/review cannot be attached to a non-synthetic product.
5. Import original reviews; inspect results and retrieve the review list/count.

Every import validates the full batch before writes, then uses one `BEGIN IMMEDIATE` SQLite transaction. Database duplicates or relationship failures during insertion roll back the entire batch, including earlier inserts. Duplicate IDs within a batch and reimported IDs reject the batch with 409; nothing is skipped or overwritten. Different IDs are treated as different records, even if their text matches: callers must maintain source-stable identifiers. JSON imports are not product updates.

Evidence and reviews are append-only in TASK-002. To correct evidence, import a new ID retaining the new source/notes, then update the selected product/cultural/compliance references; older evidence remains retrievable. This preserves imported provenance without adding a full audit/versioning system. No delete endpoint is provided. Product/culture/compliance replacements are not historically versioned.

Use your prepared files with the local server (replace paths; these are API usage examples, not supplied real data):

```sh
curl --fail-with-body -H 'Content-Type: application/json' --data-binary @/absolute/path/to/products.json http://127.0.0.1:8000/api/imports/products
curl --fail-with-body -H 'Content-Type: application/json' --data-binary @/absolute/path/to/evidence.json http://127.0.0.1:8000/api/imports/evidence
curl --fail-with-body -H 'Content-Type: text/csv' --data-binary @/absolute/path/to/reviews.csv http://127.0.0.1:8000/api/imports/reviews
```

CSV requires unique headers `id,product_id,text,language,source,synthetic`; optional headers `publication_date,rating`. Order is flexible. Unknown headers, duplicate headers, missing cells and malformed quotes are rejected. Quote text containing commas/newlines/quotes using normal CSV escaping. `synthetic` must be exactly `true` or `false`; optional date/rating cells may be empty (stored as null). Blank review text/language/source values are invalid. No metadata or original review content is fabricated to fill gaps.

The clearly labeled fixtures in `backend/tests/fixtures/` are exclusively for automated tests. The browser test imports those into its own temporary database; application startup never imports them.

## Deliberate limits

Read-only catalog UI; authoring and imports use the local API. Catalog references remain text. TASK-005 Live cards may serve explicitly preplaced local PNG/JPEG/WebP product assets through a restricted endpoint, and show separately labeled informational currency estimates. No upload, scraping, evidence authenticity detection, legal/tariff determination, approval acquisition or review analysis is provided. Speech translation is separate from verified product knowledge. The local app has no authentication and remains bound to loopback as in TASK-001. Review/evidence lists are unpaginated for the small demonstration dataset. Updating a fact does not revalidate external applicability of a previously entered compliance decision; manually review supporting evidence and notes after changes.
