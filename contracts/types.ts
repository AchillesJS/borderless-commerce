/* Generated from contracts/schema.json. Do not edit. */

export type CaptureEndMs = number;
export type CaptureOriginUnixMs = number;
export type CaptureStartMs = number;
export type Encoding = "pcm_s16le";
export type Generation = number;
export type SampleRate = 16000;
export type Sequence = number;
export type SessionId = string;
export type Generation1 = number | null;
export type Message = string | null;
export type Sequence1 = number | null;
export type Type = "bound" | "ack" | "error";
export type CustomsStatus = "unknown" | "compliant" | "noncompliant";
export type EligibilityStatus = "unknown" | "eligible" | "ineligible";
export type EvidenceIds = string[];
export type OrganizerApprovalStatus = "unknown" | "pending" | "approved" | "rejected";
export type ProductId = string;
export type VerificationNotes = string | null;
export type ZeroTariffStatus = "unknown" | "eligible" | "ineligible";
export type Country = string | null;
export type CulturalContext = string | null;
export type EvidenceIds1 = string[];
export type OriginStory = string | null;
export type ProductId1 = string;
export type ProductionProcess = string | null;
export type Region = string | null;
export type Code = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type Exponent = number;
export type PublicationDate = string;
export type SourceReference = string;
export type SourceTitle = string;
export type FactualStatement = string;
export type Id = string;
export type ProductId2 = string;
export type RetrievalDate = string | null;
export type SourceReference1 = string;
export type SourceTitle1 = string;
export type SourceType = "web" | "document" | "manufacturer" | "organizer" | "other";
export type Synthetic = boolean;
export type VerificationNotes1 = string | null;
export type VerificationStatus = "unverified" | "verified" | "rejected";
export type BaseCurrency = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type QuoteCurrency = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type Rate = string;
export type EffectiveAt = string;
export type Id1 = string;
/**
 * @minItems 1
 * @maxItems 32
 */
export type Rates = [ExchangeRate, ...ExchangeRate[]];
export type RetrievedAt = string;
export type SharedBaseCurrency = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type SourceReference2 = string;
export type SourceTitle2 = string;
export type Synthetic1 = boolean;
export type VerificationNotes2 = string | null;
export type VerificationStatus1 = "unverified" | "verified" | "rejected";
export type Database = "ok";
export type Status = "ok";
export type Ids = string[];
export type Imported = number;
export type Fallback = boolean;
export type RequestedLanguage = "en" | "zh-CN";
export type Text = string | null;
export type UsedLanguage = string | null;
export type Evidence = ProductEvidence[];
export type Brand = string | null;
export type Category = string | null;
export type CountryOfOrigin = string | null;
export type Currency = string | null;
export type Description = string | null;
export type EvidenceIds2 = string[];
export type EvidenceSources = string[];
export type Id2 = string;
export type Manufacturer = string | null;
export type MediaAssets = string[];
export type Name = string;
export type Packaging = string | null;
export type PriceMinor = number | null;
export type Quantity = string | null;
export type RegionOfOrigin = string | null;
export type Synthetic2 = boolean;
export type ReviewCount = number;
export type ImageUrl = string | null;
export type Currency1 = string;
export type Exponent1 = number | null;
export type Formatted = string;
export type MinorUnits = string;
export type ProductId3 = string;
export type ProductRevision = string;
export type Quantity1 = number;
export type RateSnapshotId = string | null;
export type BaseCurrency1 = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type EffectiveAt1 = string;
export type Inverse = boolean;
export type QuoteCurrency1 = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type Rate1 = string;
export type RetrievedAt1 = string;
export type SnapshotId = string;
export type SourceReference3 = string;
export type SourceTitle3 = string;
export type Synthetic3 = boolean;
export type VerificationStatus2 = "unverified" | "verified" | "rejected";
export type Rates1 = RateUse[];
export type Rounding = "ROUND_HALF_UP on target totals after canonical quantity multiplication";
export type Stale = boolean;
export type Status1 = "canonical" | "estimated" | "unknown_price" | "unavailable_rate" | "unsupported_currency";
export type SyntheticRate = boolean;
export type TargetCurrency = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type Warning = string | null;
export type ReviewCount1 = number;
export type Id3 = string;
export type Language = string;
export type ProductId4 = string;
export type PublicationDate1 = string | null;
export type Rating = number | null;
export type Source = string;
export type Synthetic4 = boolean;
export type Text1 = string;
export type ProductId5 = string | null;
export type SellerId = string;
export type SessionId1 = string;
export type State = "starting" | "live" | "stopping" | "ended" | "error";
export type ViewerIds = string[];
export type Candidate = string;
export type Sdpmlineindex = number | null;
export type Sdpmid = string | null;
export type Usernamefragment = string | null;
export type Code1 = string | null;
export type Message1 = string | null;
export type PeerId = string | null;
export type ProductId6 = string | null;
export type CreatedAt = string;
export type PaymentOccurred = false;
export type ProductId7 = string;
export type Quantity2 = number;
export type RequestId = string;
export type SessionId2 = string;
export type Simulation = true;
export type ViewerId = string;
export type Currency2 = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type ProductId8 = string;
export type ProductRevision1 = string;
export type Quantity3 = number;
export type RateSnapshotId1 = string | null;
export type RequestId1 = string;
export type Role = ("seller" | "viewer") | null;
export type Sdp = string | null;
export type SenderId = string | null;
export type SessionId3 = string | null;
export type SpeechCapability = string | null;
export type Enabled = boolean;
export type Muted = boolean;
export type SourceLanguage = "en";
export type Generation2 = number;
export type PreferenceRevision = number | null;
export type SessionId4 = string;
export type LoadMs = number | null;
export type Message2 = string;
export type Provider = string;
export type QueueDepth = number;
export type State1 = "disabled" | "initializing" | "ready" | "processing" | "degraded" | "error";
export type Targets = ("en" | "zh-CN")[];
export type WarmupMs = number | null;
export type CaptureEndMs1 = number;
export type CaptureEndUnixMs = number;
export type CaptureStartMs1 = number;
export type Final = true;
export type Generation3 = number;
export type RecognitionMs = number;
export type RecognizedAt = string;
export type SegmentId = string;
export type Sequence2 = number;
export type SessionId5 = string;
export type SourceLanguage1 = "en";
export type Text2 = string;
export type CaptureEndMs2 = number;
export type CaptureEndUnixMs1 = number;
export type CaptureStartMs2 = number;
export type Final1 = true;
export type Generation4 = number;
export type Provider1 = string;
export type SegmentId1 = string;
export type Sequence3 = number;
export type SessionId6 = string;
export type SourceLanguage2 = "en";
export type TargetLanguage = "en" | "zh-CN";
export type TranslatedAt = string;
export type TranslatedText = string;
export type TranslationMs = number;
export type Type1 = "status" | "transcript" | "subtitle" | "clear";
export type Enabled1 = boolean;
export type IncludeOriginal = boolean;
export type Language1 = "en" | "zh-CN";
export type Revision = number;
export type TargetId = string | null;
export type Type2 =
  | "register"
  | "registered"
  | "snapshot"
  | "offer"
  | "answer"
  | "ice"
  | "product"
  | "live"
  | "leave"
  | "end"
  | "heartbeat"
  | "error"
  | "speech.control"
  | "speech.preference"
  | "speech"
  | "viewer.preference"
  | "viewer.preference.updated"
  | "commerce.purchase"
  | "commerce.receipt";
export type Version = 1;
export type Currency3 = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type DisplayLanguage = "en" | "zh-CN";
export type Language2 = string;
export type Revision1 = number;
export type SubtitlesEnabled = boolean;
export type ViewerId1 = string;
export type Capability = string;
export type Generation5 = number;
export type PeerId1 = string;
export type SessionId7 = string;
export type Id4 = string;
export type Message3 = string;
export type OccurredAt = string;
export type Type3 = "connection.ready" | "ping" | "pong" | "error";
export type Version1 = 1;

export interface SharedContracts {
  audio_metadata: AudioMetadata;
  audio_reply: AudioReply;
  compliance: ProductCompliance;
  culture: CulturalKnowledge;
  currency_metadata: CurrencyMetadata;
  evidence: ProductEvidence;
  exchange_rate: ExchangeRate;
  exchange_rate_snapshot: ExchangeRateSnapshot;
  health: Health;
  import_result: ImportResult;
  localized_product: LocalizedProduct;
  money: Money;
  price_quote: PriceQuote;
  product: Product;
  product_detail: ProductDetail;
  product_summary: ProductSummary;
  rate_use: RateUse;
  review: Review;
  session_snapshot: SessionSnapshot;
  signal_event: SignalEvent;
  simulated_purchase: SimulatedPurchase;
  simulated_purchase_request: SimulatedPurchaseRequest;
  speech_bind: SpeechBind;
  speech_control: SpeechControl;
  speech_event: SpeechEvent;
  speech_status: SpeechStatus;
  stream_event: StreamEvent;
  subtitle_preference: SubtitlePreference;
  transcript_segment: TranscriptSegment;
  translation_segment: TranslationSegment;
  viewer_preference: ViewerPreference;
}
export interface AudioMetadata {
  capture_end_ms: CaptureEndMs;
  capture_origin_unix_ms: CaptureOriginUnixMs;
  capture_start_ms: CaptureStartMs;
  encoding: Encoding;
  generation: Generation;
  sample_rate: SampleRate;
  sequence: Sequence;
  session_id: SessionId;
}
export interface AudioReply {
  generation: Generation1;
  message: Message;
  sequence: Sequence1;
  type: Type;
}
export interface ProductCompliance {
  customs_status: CustomsStatus;
  eligibility_status: EligibilityStatus;
  evidence_ids: EvidenceIds;
  organizer_approval_status: OrganizerApprovalStatus;
  product_id: ProductId;
  verification_notes: VerificationNotes;
  zero_tariff_status: ZeroTariffStatus;
}
export interface CulturalKnowledge {
  country: Country;
  cultural_context: CulturalContext;
  evidence_ids: EvidenceIds1;
  origin_story: OriginStory;
  product_id: ProductId1;
  production_process: ProductionProcess;
  region: Region;
}
export interface CurrencyMetadata {
  code: Code;
  exponent: Exponent;
  publication_date: PublicationDate;
  source_reference: SourceReference;
  source_title: SourceTitle;
}
export interface ProductEvidence {
  factual_statement: FactualStatement;
  id: Id;
  product_id: ProductId2;
  retrieval_date: RetrievalDate;
  source_reference: SourceReference1;
  source_title: SourceTitle1;
  source_type: SourceType;
  synthetic: Synthetic;
  verification_notes: VerificationNotes1;
  verification_status: VerificationStatus;
}
export interface ExchangeRate {
  base_currency: BaseCurrency;
  quote_currency: QuoteCurrency;
  rate: Rate;
}
export interface ExchangeRateSnapshot {
  effective_at: EffectiveAt;
  id: Id1;
  rates: Rates;
  retrieved_at: RetrievedAt;
  shared_base_currency: SharedBaseCurrency;
  source_reference: SourceReference2;
  source_title: SourceTitle2;
  synthetic: Synthetic1;
  verification_notes: VerificationNotes2;
  verification_status: VerificationStatus1;
}
export interface Health {
  database: Database;
  status: Status;
}
export interface ImportResult {
  ids: Ids;
  imported: Imported;
}
export interface LocalizedProduct {
  description: LocalizedText;
  detail: ProductDetail;
  image_url: ImageUrl;
  name: LocalizedText;
  price: PriceQuote;
}
export interface LocalizedText {
  fallback: Fallback;
  requested_language: RequestedLanguage;
  text: Text;
  used_language: UsedLanguage;
}
export interface ProductDetail {
  compliance: ProductCompliance;
  culture: CulturalKnowledge;
  evidence: Evidence;
  product: Product;
  review_count: ReviewCount;
}
export interface Product {
  brand: Brand;
  category: Category;
  characteristics: Characteristics;
  country_of_origin: CountryOfOrigin;
  currency: Currency;
  description: Description;
  evidence_ids: EvidenceIds2;
  evidence_sources: EvidenceSources;
  id: Id2;
  localized_descriptions: LocalizedDescriptions;
  localized_names: LocalizedNames;
  manufacturer: Manufacturer;
  media_assets: MediaAssets;
  name: Name;
  packaging: Packaging;
  price_minor: PriceMinor;
  quantity: Quantity;
  region_of_origin: RegionOfOrigin;
  synthetic: Synthetic2;
  usage_instructions: UsageInstructions;
  verified_facts: VerifiedFacts;
}
export interface Characteristics {
  [k: string]: string;
}
export interface LocalizedDescriptions {
  [k: string]: string;
}
export interface LocalizedNames {
  [k: string]: string;
}
export interface UsageInstructions {
  [k: string]: string;
}
export interface VerifiedFacts {
  [k: string]: string;
}
export interface PriceQuote {
  estimated_total: Money | null;
  estimated_unit: Money | null;
  original_total: Money | null;
  original_unit: Money | null;
  product_id: ProductId3;
  product_revision: ProductRevision;
  quantity: Quantity1;
  rate_snapshot_id: RateSnapshotId;
  rates: Rates1;
  rounding: Rounding;
  stale: Stale;
  status: Status1;
  synthetic_rate: SyntheticRate;
  target_currency: TargetCurrency;
  warning: Warning;
}
export interface Money {
  currency: Currency1;
  exponent: Exponent1;
  formatted: Formatted;
  minor_units: MinorUnits;
}
export interface RateUse {
  base_currency: BaseCurrency1;
  effective_at: EffectiveAt1;
  inverse: Inverse;
  quote_currency: QuoteCurrency1;
  rate: Rate1;
  retrieved_at: RetrievedAt1;
  snapshot_id: SnapshotId;
  source_reference: SourceReference3;
  source_title: SourceTitle3;
  synthetic: Synthetic3;
  verification_status: VerificationStatus2;
}
export interface ProductSummary {
  compliance: ProductCompliance;
  product: Product;
  review_count: ReviewCount1;
}
export interface Review {
  id: Id3;
  language: Language;
  product_id: ProductId4;
  publication_date: PublicationDate1;
  rating: Rating;
  source: Source;
  synthetic: Synthetic4;
  text: Text1;
}
export interface SessionSnapshot {
  product_id: ProductId5;
  seller_id: SellerId;
  session_id: SessionId1;
  state: State;
  viewer_ids: ViewerIds;
}
/**
 * Session-scoped control protocol. Sender identity is always bound to the socket.
 */
export interface SignalEvent {
  candidate: IceCandidate | null;
  code: Code1;
  message: Message1;
  peer_id: PeerId;
  product_id: ProductId6;
  purchase_receipt: SimulatedPurchase | null;
  purchase_request: SimulatedPurchaseRequest | null;
  role: Role;
  sdp: Sdp;
  sender_id: SenderId;
  session_id: SessionId3;
  snapshot: SessionSnapshot | null;
  speech_capability: SpeechCapability;
  speech_control: SpeechControl | null;
  speech_event: SpeechEvent | null;
  speech_preference: SubtitlePreference | null;
  target_id: TargetId;
  type: Type2;
  version: Version;
  viewer_preference: ViewerPreference | null;
}
export interface IceCandidate {
  candidate: Candidate;
  sdpMLineIndex: Sdpmlineindex;
  sdpMid: Sdpmid;
  usernameFragment: Usernamefragment;
}
export interface SimulatedPurchase {
  created_at: CreatedAt;
  payment_occurred: PaymentOccurred;
  price: PriceQuote;
  product_id: ProductId7;
  quantity: Quantity2;
  request_id: RequestId;
  session_id: SessionId2;
  simulation: Simulation;
  viewer_id: ViewerId;
}
export interface SimulatedPurchaseRequest {
  currency: Currency2;
  product_id: ProductId8;
  product_revision: ProductRevision1;
  quantity: Quantity3;
  rate_snapshot_id: RateSnapshotId1;
  request_id: RequestId1;
}
export interface SpeechControl {
  enabled: Enabled;
  muted: Muted;
  source_language: SourceLanguage;
}
export interface SpeechEvent {
  generation: Generation2;
  preference_revision: PreferenceRevision;
  session_id: SessionId4;
  status: SpeechStatus | null;
  transcript: TranscriptSegment | null;
  translation: TranslationSegment | null;
  type: Type1;
}
export interface SpeechStatus {
  load_ms: LoadMs;
  message: Message2;
  provider: Provider;
  queue_depth: QueueDepth;
  state: State1;
  targets: Targets;
  warmup_ms: WarmupMs;
}
export interface TranscriptSegment {
  capture_end_ms: CaptureEndMs1;
  capture_end_unix_ms: CaptureEndUnixMs;
  capture_start_ms: CaptureStartMs1;
  final: Final;
  generation: Generation3;
  recognition_ms: RecognitionMs;
  recognized_at: RecognizedAt;
  segment_id: SegmentId;
  sequence: Sequence2;
  session_id: SessionId5;
  source_language: SourceLanguage1;
  text: Text2;
}
export interface TranslationSegment {
  capture_end_ms: CaptureEndMs2;
  capture_end_unix_ms: CaptureEndUnixMs1;
  capture_start_ms: CaptureStartMs2;
  final: Final1;
  generation: Generation4;
  provider: Provider1;
  segment_id: SegmentId1;
  sequence: Sequence3;
  session_id: SessionId6;
  source_language: SourceLanguage2;
  target_language: TargetLanguage;
  translated_at: TranslatedAt;
  translated_text: TranslatedText;
  translation_ms: TranslationMs;
}
export interface SubtitlePreference {
  enabled: Enabled1;
  include_original: IncludeOriginal;
  language: Language1;
  revision: Revision;
}
export interface ViewerPreference {
  currency: Currency3;
  display_language: DisplayLanguage;
  language: Language2;
  revision: Revision1;
  subtitles_enabled: SubtitlesEnabled;
  viewer_id: ViewerId1;
}
export interface SpeechBind {
  capability: Capability;
  generation: Generation5;
  peer_id: PeerId1;
  session_id: SessionId7;
}
export interface StreamEvent {
  id: Id4;
  message: Message3;
  occurred_at: OccurredAt;
  type: Type3;
  version: Version1;
}
