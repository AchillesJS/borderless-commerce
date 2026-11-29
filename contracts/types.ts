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
export type FactualStatement = string;
export type Id = string;
export type ProductId2 = string;
export type RetrievalDate = string | null;
export type SourceReference = string;
export type SourceTitle = string;
export type SourceType = "web" | "document" | "manufacturer" | "organizer" | "other";
export type Synthetic = boolean;
export type VerificationNotes1 = string | null;
export type VerificationStatus = "unverified" | "verified" | "rejected";
export type Database = "ok";
export type Status = "ok";
export type Ids = string[];
export type Imported = number;
export type Brand = string | null;
export type Category = string | null;
export type CountryOfOrigin = string | null;
export type Currency = string | null;
export type Description = string | null;
export type EvidenceIds2 = string[];
export type EvidenceSources = string[];
export type Id1 = string;
export type Manufacturer = string | null;
export type MediaAssets = string[];
export type Name = string;
export type Packaging = string | null;
export type PriceMinor = number | null;
export type Quantity = string | null;
export type RegionOfOrigin = string | null;
export type Synthetic1 = boolean;
export type Evidence = ProductEvidence[];
export type ReviewCount = number;
export type ReviewCount1 = number;
export type Id2 = string;
export type Language = string;
export type ProductId3 = string;
export type PublicationDate = string | null;
export type Rating = number | null;
export type Source = string;
export type Synthetic2 = boolean;
export type Text = string;
export type ProductId4 = string | null;
export type SellerId = string;
export type SessionId1 = string;
export type State = "starting" | "live" | "stopping" | "ended" | "error";
export type ViewerIds = string[];
export type Candidate = string;
export type Sdpmlineindex = number | null;
export type Sdpmid = string | null;
export type Usernamefragment = string | null;
export type Code = string | null;
export type Message1 = string | null;
export type PeerId = string | null;
export type ProductId5 = string | null;
export type Role = ("seller" | "viewer") | null;
export type Sdp = string | null;
export type SenderId = string | null;
export type SessionId2 = string | null;
export type SpeechCapability = string | null;
export type Enabled = boolean;
export type Muted = boolean;
export type SourceLanguage = "en";
export type Generation2 = number;
export type PreferenceRevision = number | null;
export type SessionId3 = string;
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
export type SessionId4 = string;
export type SourceLanguage1 = "en";
export type Text1 = string;
export type CaptureEndMs2 = number;
export type CaptureEndUnixMs1 = number;
export type CaptureStartMs2 = number;
export type Final1 = true;
export type Generation4 = number;
export type Provider1 = string;
export type SegmentId1 = string;
export type Sequence3 = number;
export type SessionId5 = string;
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
  | "speech";
export type Version = 1;
export type Capability = string;
export type Generation5 = number;
export type PeerId1 = string;
export type SessionId6 = string;
export type Id3 = string;
export type Message3 = string;
export type OccurredAt = string;
export type Type3 = "connection.ready" | "ping" | "pong" | "error";
export type Version1 = 1;
export type Currency1 = string;
export type Language2 = string;
export type SubtitlesEnabled = boolean;
export type ViewerId = string;

export interface SharedContracts {
  audio_metadata: AudioMetadata;
  audio_reply: AudioReply;
  compliance: ProductCompliance;
  culture: CulturalKnowledge;
  evidence: ProductEvidence;
  health: Health;
  import_result: ImportResult;
  product: Product;
  product_detail: ProductDetail;
  product_summary: ProductSummary;
  review: Review;
  session_snapshot: SessionSnapshot;
  signal_event: SignalEvent;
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
export interface ProductEvidence {
  factual_statement: FactualStatement;
  id: Id;
  product_id: ProductId2;
  retrieval_date: RetrievalDate;
  source_reference: SourceReference;
  source_title: SourceTitle;
  source_type: SourceType;
  synthetic: Synthetic;
  verification_notes: VerificationNotes1;
  verification_status: VerificationStatus;
}
export interface Health {
  database: Database;
  status: Status;
}
export interface ImportResult {
  ids: Ids;
  imported: Imported;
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
  id: Id1;
  localized_descriptions: LocalizedDescriptions;
  localized_names: LocalizedNames;
  manufacturer: Manufacturer;
  media_assets: MediaAssets;
  name: Name;
  packaging: Packaging;
  price_minor: PriceMinor;
  quantity: Quantity;
  region_of_origin: RegionOfOrigin;
  synthetic: Synthetic1;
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
export interface ProductDetail {
  compliance: ProductCompliance;
  culture: CulturalKnowledge;
  evidence: Evidence;
  product: Product;
  review_count: ReviewCount;
}
export interface ProductSummary {
  compliance: ProductCompliance;
  product: Product;
  review_count: ReviewCount1;
}
export interface Review {
  id: Id2;
  language: Language;
  product_id: ProductId3;
  publication_date: PublicationDate;
  rating: Rating;
  source: Source;
  synthetic: Synthetic2;
  text: Text;
}
export interface SessionSnapshot {
  product_id: ProductId4;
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
  code: Code;
  message: Message1;
  peer_id: PeerId;
  product_id: ProductId5;
  role: Role;
  sdp: Sdp;
  sender_id: SenderId;
  session_id: SessionId2;
  snapshot: SessionSnapshot | null;
  speech_capability: SpeechCapability;
  speech_control: SpeechControl | null;
  speech_event: SpeechEvent | null;
  speech_preference: SubtitlePreference | null;
  target_id: TargetId;
  type: Type2;
  version: Version;
}
export interface IceCandidate {
  candidate: Candidate;
  sdpMLineIndex: Sdpmlineindex;
  sdpMid: Sdpmid;
  usernameFragment: Usernamefragment;
}
export interface SpeechControl {
  enabled: Enabled;
  muted: Muted;
  source_language: SourceLanguage;
}
export interface SpeechEvent {
  generation: Generation2;
  preference_revision: PreferenceRevision;
  session_id: SessionId3;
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
  session_id: SessionId4;
  source_language: SourceLanguage1;
  text: Text1;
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
  session_id: SessionId5;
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
export interface SpeechBind {
  capability: Capability;
  generation: Generation5;
  peer_id: PeerId1;
  session_id: SessionId6;
}
export interface StreamEvent {
  id: Id3;
  message: Message3;
  occurred_at: OccurredAt;
  type: Type3;
  version: Version1;
}
export interface ViewerPreference {
  currency: Currency1;
  language: Language2;
  subtitles_enabled: SubtitlesEnabled;
  viewer_id: ViewerId;
}
