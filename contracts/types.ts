/* Generated from contracts/schema.json. Do not edit. */

export type AnalysisVersion = string;
export type AnalyzedAt = string;
export type DatasetFingerprint = string;
export type Id = string;
export type ReviewId = string;
export type Text = string;
export type Excerpts = ReviewExcerpt[];
export type Interpretations = string[];
export type Kind =
  "neutral" | "aspect" | "positive" | "negative" | "need" | "motivation" | "objection" | "question" | "scenario";
export type Limitation = string;
export type ProportionBasisPoints = number;
export type Recommendation = string;
export type ReviewIds = string[];
export type SampleSize = number;
export type SupportingCount = number;
export type Topic =
  "quality" | "price" | "packaging" | "delivery" | "usage" | "taste" | "design" | "service" | "origin" | "other";
export type Insights = ReviewInsight[];
export type Limitations = string[];
/**
 * @maxItems 10
 */
export type Findings =
  | []
  | [ReviewFinding]
  | [ReviewFinding, ReviewFinding]
  | [ReviewFinding, ReviewFinding, ReviewFinding]
  | [ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding]
  | [ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding]
  | [ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding]
  | [ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding]
  | [
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding
    ]
  | [
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding
    ]
  | [
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding
    ];
export type Excerpt = string;
export type Interpretation = string;
export type Kind1 =
  "neutral" | "aspect" | "positive" | "negative" | "need" | "motivation" | "objection" | "question" | "scenario";
export type Topic1 =
  "quality" | "price" | "packaging" | "delivery" | "usage" | "taste" | "design" | "service" | "origin" | "other";
export type ProcessingMs = number;
export type ReviewId1 = string;
export type Sentiment = "positive" | "neutral" | "negative" | "uncertain";
export type Observations = ReviewObservation[];
export type ProductId = string;
export type Provider = string;
export type Id1 = string;
export type Language = string;
export type ProductId1 = string;
export type PublicationDate = string | null;
export type Rating = number | null;
export type Source = string;
export type Synthetic = boolean;
export type Text1 = string;
export type Reviews = Review[];
export type SampleSize1 = number;
export type Sentiment1 = "positive" | "neutral" | "negative" | "uncertain";
export type Synthetic1 = boolean;
export type Completed = number;
export type Error = string | null;
export type Id2 = string;
export type ProductId2 = string;
export type State = "queued" | "running" | "complete" | "error" | "stale";
export type Total = number;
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
export type Id3 = string;
export type Language1 = "en" | "zh-CN";
export type ReplyTo = string | null;
export type Text2 = string;
export type ClassificationStatus = "pending" | "ready" | "error" | "not_applicable";
export type CreatedAt = string;
export type Id4 = string;
export type Intent = ("product_question" | "objection" | "other") | null;
export type Language2 = "en" | "zh-CN";
export type ProductId3 = string | null;
export type ReplyTo1 = string | null;
export type Role = "seller" | "viewer";
export type SenderId = string;
export type SessionId1 = string;
export type TargetLanguage = "en" | "zh-CN";
export type Text3 = string;
export type Topics = (
  "quality" | "price" | "packaging" | "delivery" | "usage" | "taste" | "design" | "service" | "origin" | "other"
)[];
export type TranslatedText = string | null;
export type TranslationError = string | null;
export type TranslationMs = number | null;
export type TranslationStatus = "pending" | "ready" | "unchanged" | "error";
export type ViewerId = string;
export type ClassifiedCount = number;
export type Limitation1 = string;
export type RetainedMessageCount = number;
export type SessionId2 = string;
export type SuggestedTopics = string[];
export type ViewerMessageCount = number;
export type ViewerQuestionCount = number;
/**
 * @maxItems 20
 */
export type Messages =
  | []
  | [ChatMessage]
  | [ChatMessage, ChatMessage]
  | [ChatMessage, ChatMessage, ChatMessage]
  | [ChatMessage, ChatMessage, ChatMessage, ChatMessage]
  | [ChatMessage, ChatMessage, ChatMessage, ChatMessage, ChatMessage]
  | [ChatMessage, ChatMessage, ChatMessage, ChatMessage, ChatMessage, ChatMessage]
  | [ChatMessage, ChatMessage, ChatMessage, ChatMessage, ChatMessage, ChatMessage, ChatMessage]
  | [ChatMessage, ChatMessage, ChatMessage, ChatMessage, ChatMessage, ChatMessage, ChatMessage, ChatMessage]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ]
  | [
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage,
      ChatMessage
    ];
export type SessionId3 = string;
export type Initialized = boolean;
export type LoadMs = number | null;
export type ModelPresent = boolean;
export type PendingCalls = number;
export type Provider1 = string;
export type CustomsStatus = "unknown" | "compliant" | "noncompliant";
export type EligibilityStatus = "unknown" | "eligible" | "ineligible";
export type EvidenceIds = string[];
export type OrganizerApprovalStatus = "unknown" | "pending" | "approved" | "rejected";
export type ProductId4 = string;
export type VerificationNotes = string | null;
export type ZeroTariffStatus = "unknown" | "eligible" | "ineligible";
/**
 * @maxItems 6
 */
export type Context =
  | []
  | [string]
  | [string, string]
  | [string, string, string]
  | [string, string, string, string]
  | [string, string, string, string, string]
  | [string, string, string, string, string, string];
export type Language3 = "en" | "zh-CN";
export type ProductId5 = string;
export type Question = string;
export type AnalysisFingerprint = string | null;
export type Country = string | null;
export type CulturalContext = string | null;
export type EvidenceIds1 = string[];
export type OriginStory = string | null;
export type ProductId6 = string;
export type ProductionProcess = string | null;
export type Region = string | null;
export type EvidenceId = string;
export type SourceReference = string;
export type SourceTitle = string;
export type Synthetic2 = boolean;
export type Text4 = string;
export type Facts = EvidenceQuote[];
export type GeneratedAt = string;
export type Grounding = "related_verified_evidence" | "insufficient_information";
export type Id5 = string;
export type Intent1 = "product_question" | "objection" | "other";
/**
 * @maxItems 6
 */
export type Keywords =
  | []
  | [string]
  | [string, string]
  | [string, string, string]
  | [string, string, string, string]
  | [string, string, string, string, string]
  | [string, string, string, string, string, string];
/**
 * @minItems 1
 * @maxItems 3
 */
export type Topics1 =
  | ["quality" | "price" | "packaging" | "delivery" | "usage" | "taste" | "design" | "service" | "origin" | "other"]
  | [
      "quality" | "price" | "packaging" | "delivery" | "usage" | "taste" | "design" | "service" | "origin" | "other",
      "quality" | "price" | "packaging" | "delivery" | "usage" | "taste" | "design" | "service" | "origin" | "other"
    ]
  | [
      "quality" | "price" | "packaging" | "delivery" | "usage" | "taste" | "design" | "service" | "origin" | "other",
      "quality" | "price" | "packaging" | "delivery" | "usage" | "taste" | "design" | "service" | "origin" | "other",
      "quality" | "price" | "packaging" | "delivery" | "usage" | "taste" | "design" | "service" | "origin" | "other"
    ];
export type InterpretationMethod = "model" | "safety_policy";
export type Limitations1 = string[];
export type MissingInformation = string[];
export type ProductId7 = string;
export type Provider2 = string;
export type Question1 = string;
export type ReviewInsights = ReviewInsight[];
export type SuggestedReply = string;
export type Synthetic3 = boolean;
export type TalkingPoints = string[];
export type TranslatedQuestion = string | null;
export type Code = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type Exponent = number;
export type PublicationDate1 = string;
export type SourceReference1 = string;
export type SourceTitle1 = string;
export type FactualStatement = string;
export type Id6 = string;
export type ProductId8 = string;
export type RetrievalDate = string | null;
export type SourceReference2 = string;
export type SourceTitle2 = string;
export type SourceType = "web" | "document" | "manufacturer" | "organizer" | "other";
export type Synthetic4 = boolean;
export type VerificationNotes1 = string | null;
export type VerificationStatus = "unverified" | "verified" | "rejected";
export type BaseCurrency = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type QuoteCurrency = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type Rate = string;
export type EffectiveAt = string;
export type Id7 = string;
/**
 * @minItems 1
 * @maxItems 32
 */
export type Rates = [ExchangeRate, ...ExchangeRate[]];
export type RetrievedAt = string;
export type SharedBaseCurrency = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type SourceReference3 = string;
export type SourceTitle3 = string;
export type Synthetic5 = boolean;
export type VerificationNotes2 = string | null;
export type VerificationStatus1 = "unverified" | "verified" | "rejected";
export type Database = "ok";
export type Status = "ok";
export type Ids = string[];
export type Imported = number;
export type Fallback = boolean;
export type RequestedLanguage = "en" | "zh-CN";
export type Text5 = string | null;
export type UsedLanguage = string | null;
export type Evidence = ProductEvidence[];
export type Brand = string | null;
export type Category = string | null;
export type CountryOfOrigin = string | null;
export type Currency = string | null;
export type Description = string | null;
export type EvidenceIds2 = string[];
export type EvidenceSources = string[];
export type Id8 = string;
export type Manufacturer = string | null;
export type MediaAssets = string[];
export type Name = string;
export type Packaging = string | null;
export type PriceMinor = number | null;
export type Quantity = string | null;
export type RegionOfOrigin = string | null;
export type Synthetic6 = boolean;
export type ReviewCount = number;
export type ImageUrl = string | null;
export type Currency1 = string;
export type Exponent1 = number | null;
export type Formatted = string;
export type MinorUnits = string;
export type ProductId9 = string;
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
export type SourceReference4 = string;
export type SourceTitle4 = string;
export type Synthetic7 = boolean;
export type VerificationStatus2 = "unverified" | "verified" | "rejected";
export type Rates1 = RateUse[];
export type Rounding = "ROUND_HALF_UP on target totals after canonical quantity multiplication";
export type Stale = boolean;
export type Status1 = "canonical" | "estimated" | "unknown_price" | "unavailable_rate" | "unsupported_currency";
export type SyntheticRate = boolean;
export type TargetCurrency = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type Warning = string | null;
export type ReviewCount1 = number;
/**
 * @maxItems 10
 */
export type Findings1 =
  | []
  | [ReviewFinding]
  | [ReviewFinding, ReviewFinding]
  | [ReviewFinding, ReviewFinding, ReviewFinding]
  | [ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding]
  | [ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding]
  | [ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding]
  | [ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding, ReviewFinding]
  | [
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding
    ]
  | [
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding
    ]
  | [
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding,
      ReviewFinding
    ];
export type Sentiment2 = "positive" | "neutral" | "negative" | "uncertain";
export type ProductId10 = string | null;
export type SellerId = string;
export type SessionId4 = string;
export type State1 = "starting" | "live" | "stopping" | "ended" | "error";
export type ViewerIds = string[];
export type Candidate = string;
export type Sdpmlineindex = number | null;
export type Sdpmid = string | null;
export type Usernamefragment = string | null;
export type Code1 = string | null;
export type Id9 = string;
/**
 * @maxItems 3
 */
export type ParticipantIds = [] | [string] | [string, string] | [string, string, string];
export type SessionId5 = string;
export type Simulated = true;
export type State2 = "open" | "closed";
export type WinnerId = string | null;
export type DrawId = string | null;
export type Message1 = string | null;
export type PeerId = string | null;
export type ProductId11 = string | null;
export type CreatedAt1 = string;
export type PaymentOccurred = false;
export type ProductId12 = string;
export type Quantity2 = number;
export type RequestId = string;
export type SessionId6 = string;
export type Simulation = true;
export type ViewerId1 = string;
export type Currency2 = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type ProductId13 = string;
export type ProductRevision1 = string;
export type Quantity3 = number;
export type RateSnapshotId1 = string | null;
export type RequestId1 = string;
export type Role1 = ("seller" | "viewer") | null;
export type Sdp = string | null;
export type SenderId1 = string | null;
export type SessionId7 = string | null;
export type SpeechCapability = string | null;
export type Enabled = boolean;
export type Muted = boolean;
export type SourceLanguage = "en";
export type Generation2 = number;
export type PreferenceRevision = number | null;
export type SessionId8 = string;
export type LoadMs1 = number | null;
export type Message2 = string;
export type Provider3 = string;
export type QueueDepth = number;
export type State3 = "disabled" | "initializing" | "ready" | "processing" | "degraded" | "error";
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
export type SessionId9 = string;
export type SourceLanguage1 = "en";
export type Text6 = string;
export type CaptureEndMs2 = number;
export type CaptureEndUnixMs1 = number;
export type CaptureStartMs2 = number;
export type Final1 = true;
export type Generation4 = number;
export type Provider4 = string;
export type SegmentId1 = string;
export type Sequence3 = number;
export type SessionId10 = string;
export type SourceLanguage2 = "en";
export type TargetLanguage1 = "en" | "zh-CN";
export type TranslatedAt = string;
export type TranslatedText1 = string;
export type TranslationMs1 = number;
export type Type1 = "status" | "transcript" | "subtitle" | "clear";
export type Enabled1 = boolean;
export type IncludeOriginal = boolean;
export type Language4 = "en" | "zh-CN";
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
  | "commerce.receipt"
  | "chat.send"
  | "chat.update"
  | "draw.start"
  | "draw.join"
  | "draw.close"
  | "draw.update";
export type Version = 1;
export type Currency3 = "CNY" | "USD" | "RUB" | "EUR" | "JPY" | "KWD";
export type DisplayLanguage = "en" | "zh-CN";
export type Language5 = string;
export type Revision1 = number;
export type SubtitlesEnabled = boolean;
export type ViewerId2 = string;
export type Capability = string;
export type Generation5 = number;
export type PeerId1 = string;
export type SessionId11 = string;
export type Id10 = string;
export type Message3 = string;
export type OccurredAt = string;
export type Type3 = "connection.ready" | "ping" | "pong" | "error";
export type Version1 = 1;
export type TranslatedText2 = string;

export interface SharedContracts {
  analysis_report: AnalysisReport;
  analysis_status: AnalysisStatus;
  audio_metadata: AudioMetadata;
  audio_reply: AudioReply;
  chat_input: ChatInput;
  chat_message: ChatMessage;
  chat_update: ChatUpdate;
  commerce_readiness: CommerceReadiness;
  compliance: ProductCompliance;
  copilot_request: CopilotRequest;
  copilot_suggestion: CopilotSuggestion;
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
  question_meaning: QuestionMeaning;
  rate_use: RateUse;
  review: Review;
  review_interpretation: ReviewInterpretation;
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
  text_translation: TextTranslation;
  transcript_segment: TranscriptSegment;
  translation_segment: TranslationSegment;
  viewer_preference: ViewerPreference;
}
export interface AnalysisReport {
  analysis_version: AnalysisVersion;
  analyzed_at: AnalyzedAt;
  aspect_counts: AspectCounts;
  dataset_fingerprint: DatasetFingerprint;
  distribution: Distribution;
  id: Id;
  insights: Insights;
  limitations: Limitations;
  observations: Observations;
  product_id: ProductId;
  provider: Provider;
  reviews: Reviews;
  sample_size: SampleSize1;
  sentiment: Sentiment1;
  synthetic: Synthetic1;
}
export interface AspectCounts {
  [k: string]: number;
}
export interface Distribution {
  [k: string]: number;
}
export interface ReviewInsight {
  excerpts: Excerpts;
  interpretations: Interpretations;
  kind: Kind;
  limitation: Limitation;
  proportion_basis_points: ProportionBasisPoints;
  recommendation: Recommendation;
  review_ids: ReviewIds;
  sample_size: SampleSize;
  supporting_count: SupportingCount;
  topic: Topic;
}
export interface ReviewExcerpt {
  review_id: ReviewId;
  text: Text;
}
export interface ReviewObservation {
  findings: Findings;
  processing_ms: ProcessingMs;
  review_id: ReviewId1;
  sentiment: Sentiment;
}
export interface ReviewFinding {
  excerpt: Excerpt;
  interpretation: Interpretation;
  kind: Kind1;
  topic: Topic1;
}
export interface Review {
  id: Id1;
  language: Language;
  product_id: ProductId1;
  publication_date: PublicationDate;
  rating: Rating;
  source: Source;
  synthetic: Synthetic;
  text: Text1;
}
export interface AnalysisStatus {
  completed: Completed;
  error: Error;
  id: Id2;
  product_id: ProductId2;
  report: AnalysisReport | null;
  state: State;
  total: Total;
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
export interface ChatInput {
  id: Id3;
  language: Language1;
  reply_to: ReplyTo;
  text: Text2;
}
export interface ChatMessage {
  classification_status: ClassificationStatus;
  created_at: CreatedAt;
  id: Id4;
  intent: Intent;
  language: Language2;
  product_id: ProductId3;
  reply_to: ReplyTo1;
  role: Role;
  sender_id: SenderId;
  session_id: SessionId1;
  target_language: TargetLanguage;
  text: Text3;
  topics: Topics;
  translated_text: TranslatedText;
  translation_error: TranslationError;
  translation_ms: TranslationMs;
  translation_status: TranslationStatus;
  viewer_id: ViewerId;
}
export interface ChatUpdate {
  insights: LiveQuestionInsights | null;
  messages: Messages;
  session_id: SessionId3;
}
export interface LiveQuestionInsights {
  classified_count: ClassifiedCount;
  limitation: Limitation1;
  retained_message_count: RetainedMessageCount;
  session_id: SessionId2;
  suggested_topics: SuggestedTopics;
  topic_counts: TopicCounts;
  viewer_message_count: ViewerMessageCount;
  viewer_question_count: ViewerQuestionCount;
}
export interface TopicCounts {
  [k: string]: number;
}
export interface CommerceReadiness {
  initialized: Initialized;
  load_ms: LoadMs;
  model_present: ModelPresent;
  pending_calls: PendingCalls;
  provider: Provider1;
}
export interface ProductCompliance {
  customs_status: CustomsStatus;
  eligibility_status: EligibilityStatus;
  evidence_ids: EvidenceIds;
  organizer_approval_status: OrganizerApprovalStatus;
  product_id: ProductId4;
  verification_notes: VerificationNotes;
  zero_tariff_status: ZeroTariffStatus;
}
export interface CopilotRequest {
  context: Context;
  language: Language3;
  product_id: ProductId5;
  question: Question;
}
export interface CopilotSuggestion {
  analysis_fingerprint: AnalysisFingerprint;
  cultural_knowledge: CulturalKnowledge;
  facts: Facts;
  generated_at: GeneratedAt;
  grounding: Grounding;
  id: Id5;
  interpretation: QuestionMeaning;
  interpretation_method: InterpretationMethod;
  limitations: Limitations1;
  missing_information: MissingInformation;
  product_compliance: ProductCompliance;
  product_id: ProductId7;
  provider: Provider2;
  question: Question1;
  review_insights: ReviewInsights;
  suggested_reply: SuggestedReply;
  synthetic: Synthetic3;
  talking_points: TalkingPoints;
  translated_question: TranslatedQuestion;
}
export interface CulturalKnowledge {
  country: Country;
  cultural_context: CulturalContext;
  evidence_ids: EvidenceIds1;
  origin_story: OriginStory;
  product_id: ProductId6;
  production_process: ProductionProcess;
  region: Region;
}
export interface EvidenceQuote {
  evidence_id: EvidenceId;
  source_reference: SourceReference;
  source_title: SourceTitle;
  synthetic: Synthetic2;
  text: Text4;
}
export interface QuestionMeaning {
  intent: Intent1;
  keywords: Keywords;
  topics: Topics1;
}
export interface CurrencyMetadata {
  code: Code;
  exponent: Exponent;
  publication_date: PublicationDate1;
  source_reference: SourceReference1;
  source_title: SourceTitle1;
}
export interface ProductEvidence {
  factual_statement: FactualStatement;
  id: Id6;
  product_id: ProductId8;
  retrieval_date: RetrievalDate;
  source_reference: SourceReference2;
  source_title: SourceTitle2;
  source_type: SourceType;
  synthetic: Synthetic4;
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
  id: Id7;
  rates: Rates;
  retrieved_at: RetrievedAt;
  shared_base_currency: SharedBaseCurrency;
  source_reference: SourceReference3;
  source_title: SourceTitle3;
  synthetic: Synthetic5;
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
  text: Text5;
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
  id: Id8;
  localized_descriptions: LocalizedDescriptions;
  localized_names: LocalizedNames;
  manufacturer: Manufacturer;
  media_assets: MediaAssets;
  name: Name;
  packaging: Packaging;
  price_minor: PriceMinor;
  quantity: Quantity;
  region_of_origin: RegionOfOrigin;
  synthetic: Synthetic6;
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
  product_id: ProductId9;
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
  source_reference: SourceReference4;
  source_title: SourceTitle4;
  synthetic: Synthetic7;
  verification_status: VerificationStatus2;
}
export interface ProductSummary {
  compliance: ProductCompliance;
  product: Product;
  review_count: ReviewCount1;
}
export interface ReviewInterpretation {
  findings: Findings1;
  sentiment: Sentiment2;
}
export interface SessionSnapshot {
  product_id: ProductId10;
  seller_id: SellerId;
  session_id: SessionId4;
  state: State1;
  viewer_ids: ViewerIds;
}
/**
 * Session-scoped control protocol. Sender identity is always bound to the socket.
 */
export interface SignalEvent {
  candidate: IceCandidate | null;
  chat_input: ChatInput | null;
  chat_update: ChatUpdate | null;
  code: Code1;
  draw: PrizeDraw | null;
  draw_id: DrawId;
  message: Message1;
  peer_id: PeerId;
  product_id: ProductId11;
  purchase_receipt: SimulatedPurchase | null;
  purchase_request: SimulatedPurchaseRequest | null;
  role: Role1;
  sdp: Sdp;
  sender_id: SenderId1;
  session_id: SessionId7;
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
export interface PrizeDraw {
  id: Id9;
  participant_ids: ParticipantIds;
  session_id: SessionId5;
  simulated: Simulated;
  state: State2;
  winner_id: WinnerId;
}
export interface SimulatedPurchase {
  created_at: CreatedAt1;
  payment_occurred: PaymentOccurred;
  price: PriceQuote;
  product_id: ProductId12;
  quantity: Quantity2;
  request_id: RequestId;
  session_id: SessionId6;
  simulation: Simulation;
  viewer_id: ViewerId1;
}
export interface SimulatedPurchaseRequest {
  currency: Currency2;
  product_id: ProductId13;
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
  session_id: SessionId8;
  status: SpeechStatus | null;
  transcript: TranscriptSegment | null;
  translation: TranslationSegment | null;
  type: Type1;
}
export interface SpeechStatus {
  load_ms: LoadMs1;
  message: Message2;
  provider: Provider3;
  queue_depth: QueueDepth;
  state: State3;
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
  session_id: SessionId9;
  source_language: SourceLanguage1;
  text: Text6;
}
export interface TranslationSegment {
  capture_end_ms: CaptureEndMs2;
  capture_end_unix_ms: CaptureEndUnixMs1;
  capture_start_ms: CaptureStartMs2;
  final: Final1;
  generation: Generation4;
  provider: Provider4;
  segment_id: SegmentId1;
  sequence: Sequence3;
  session_id: SessionId10;
  source_language: SourceLanguage2;
  target_language: TargetLanguage1;
  translated_at: TranslatedAt;
  translated_text: TranslatedText1;
  translation_ms: TranslationMs1;
}
export interface SubtitlePreference {
  enabled: Enabled1;
  include_original: IncludeOriginal;
  language: Language4;
  revision: Revision;
}
export interface ViewerPreference {
  currency: Currency3;
  display_language: DisplayLanguage;
  language: Language5;
  revision: Revision1;
  subtitles_enabled: SubtitlesEnabled;
  viewer_id: ViewerId2;
}
export interface SpeechBind {
  capability: Capability;
  generation: Generation5;
  peer_id: PeerId1;
  session_id: SessionId11;
}
export interface StreamEvent {
  id: Id10;
  message: Message3;
  occurred_at: OccurredAt;
  type: Type3;
  version: Version1;
}
export interface TextTranslation {
  translated_text: TranslatedText2;
}
