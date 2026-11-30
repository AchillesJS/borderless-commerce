# Borderless Commerce design system

TASK-009, based on accepted commit `58a0ca2`. Presentation belongs here; media, inference, persistence and generated contracts remain with their existing owners.

## Identity

The wordmark is **borderless.** The exchange mark is an original pair of interlocking directional paths: markets meet around a shared center. Assets live in `frontend/public/brand/mark.svg` and `wordmark.svg`; the mark also serves as the favicon. Keep the mark in Forest on light surfaces and ivory in Studio, with clear space at least half its height. The brand line is “Understand markets. Connect cultures. Sell without borders.” / “洞察市场。连接文化。让生意无界。”

## Tokens and typography

`frontend/src/design/tokens.css` is the shared token source, imported by `style.css`.

| Token | Value | Use |
| --- | --- | --- |
| Forest | `#163E34` | Primary actions, navigation, brand |
| Ivory | `#F3F1E9` | Workspace canvas |
| Sage | `#CEDFBA` | Studio controls, selected states |
| Ink | `#202522` | Reading text |
| Earth | `#B58B60` | Editorial accents, focus outlines, source rules |
| Paper | `#FBFAF6` | Inputs, bounded reading surfaces |
| Line | `#D6D8CC` | Dividers, table rules |
| Muted | `#5E685E` | Supporting labels |

Interface fonts use locally installed Inter, Helvetica Neue, Arial, PingFang SC, Microsoft YaHei and system sans-serif fallbacks. Editorial headings and quotations use Georgia, Songti SC and Noto Serif CJK SC fallbacks. No external font service or font download is required. Display type is 34–44px desktop and 29–35px mobile; body is 14px with 1.6 line height; metadata is 10–12px. Small labels carry secondary information only.

Spacing tokens follow 4, 8, 12, 16, 24, 32 and 40px steps. Surfaces have 4px corners and thin rules; hierarchy comes from typography and space. Avoid decorative charts, gradients, glass surfaces and nested card collections. Earth is an accent, not small text on light backgrounds. Primary text and controls use dark/light combinations; state meaning must also appear in text.

## Reusable presentation

`design/UI.tsx` exports Brand, LanguageControl, Icon, Status, EmptyState, Dialog, AnalysisProgress and IntegrationSlot. Icons share an inline SVG stroke vocabulary. Dialog uses native modal behavior, Escape dismissal, focus containment and focus restoration. The Overview information dialog exercises it. Common native buttons, labels, selects, inputs and textareas share tokens, keyboard focus outlines and disabled states in CSS.

Existing ProductPicker, ActiveProduct, CopilotPanel and LiveCommerce remain the reusable behavioral components. Product list/photo rules, sentiment meters, analysis progress, source records, tables and disclosures share the same presentation primitives. Facts and provenance stay readable rather than appearing as arbitrary metrics.

Errors retain `role="alert"`; loading and service status use status semantics; subtitles and chat retain live regions. Native `<details>` supports evidence, facts and diagnostics disclosure. A skip link targets the main landmark. Do not use color alone for availability, unknown information or simulation status.

## Layout and screen rules

- Seller workspace: fixed 224px navigation, compact workspace header, calm ivory reading surface. Navigation includes Overview, Intelligence, Studio, Copilot and Product Catalog. Global Viewer opens separately.
- Overview: actual loaded catalog count (up to 500, visibly capped with `+`), associated review sum, product records and workflow links. No revenue, growth, audience or conversion claims.
- Intelligence: actual sample size, sentiment meters, aspect table, needs/objections/strategy and expandable supporting reviews. Progress derives from completed/total. Model interpretations retain their limitations.
- Studio: dark surface, large program video, existing input/stream/speech controls, elapsed live-phase timer, active product, chat and seller assistance. Facts/compliance collapse into a disclosure. Chat and assistance sit alongside each other on wide screens. Elapsed time restarts upon a new live phase; it is not a backend session-duration claim.
- Copilot: question, machine translation, suggested response, missing information, verified excerpts and review observations are separate labeled sections. Copying a draft never sends it; explicit seller sending is preserved.
- Catalog: localized actual records, canonical currency display plus raw minor units, origin, review count, classification and compliance; details retain evidence, characteristics and cultural context. Photography uses existing local product asset references. Missing photography is labeled, never replaced with invented merchandise.
- Viewer: minimal branded header with no seller navigation or workspace footer. Remote video, subtitle settings, independent product language/currency, original/estimated prices, simulated purchase and private multilingual chat remain available. Evidence opens inline instead of taking customers into the seller workspace. Diagnostics are collapsed by default.

At 1100px the media columns stack. At 700px seller navigation becomes a horizontally scrollable row; layouts become a single column, controls wrap, tables and meters retain bounded widths. Actual verification viewports are 1440×1000 and 390×844. Reduced motion preferences disable animation and transitions.

## Localization and data boundaries

`design/locale.ts` provides a subscribed interface-language store and `t` for controlled bilingual interface strings. English is the default, Simplified Chinese can be selected in every screen, and the choice persists locally when storage is available. Switching labels does not remount the media owner. Do not pass user content, evidence, backend model output or arbitrary product fields through `t`.

Viewer interface language, product display language, subtitle language, chat language and currency are distinct choices. `ActiveProduct` uses its explicit product language prop; Studio passes its interface locale. The Viewer retains its own product preference. Original text, missing-localization fallbacks, synthetic labels, rate provenance, stale warnings and “NO PAYMENT” simulation disclosures must remain visible. Raw provider messages and enum values may retain their original language.

## TASK-007 and TASK-010 integration

Stable presentation slots are rendered by `IntegrationSlot`:

| DOM hook | Placement | Owner |
| --- | --- | --- |
| `data-integration-slot="scenes"` | Studio, after program/product area | TASK-007 scene controls |
| `data-integration-slot="prizes"` | Studio, alongside scenes | TASK-007 prize controls |
| `data-integration-slot="story"` | Independent viewer, after program/product area | TASK-007 cultural story |

Replace a slot's placeholder content with the owning feature's React component. Slot hooks are layout identifiers, not event protocols. No scene engine, prize state, scene data or competing media stream exists here. TASK-007 must retain the existing controller's ownership of capture, tracks, signaling and teardown. Mount scene UI through the owner's agreed interface; never create a second capture pipeline from these slots.

TASK-010 can consume the brand, tokens, native controls, status/error conventions and evidence disclosures. Reuse existing product IDs, API responses and language/currency preferences. No TASK-010 API or feature contract was supplied, so this change creates no speculative endpoint, callback protocol or data schema. Coordinate behavior separately before introducing one. DATA-001 remains responsible for real product records, reviews, evidence and photography; TASK-009 imports no production data.
