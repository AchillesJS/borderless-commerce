/* Generated from contracts/schema.json. Do not edit. */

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
export type SessionId = string;
export type State = "starting" | "live" | "stopping" | "ended" | "error";
export type ViewerIds = string[];
export type Candidate = string;
export type Sdpmlineindex = number | null;
export type Sdpmid = string | null;
export type Usernamefragment = string | null;
export type Code = string | null;
export type Message = string | null;
export type PeerId = string | null;
export type ProductId5 = string | null;
export type Role = ("seller" | "viewer") | null;
export type Sdp = string | null;
export type SenderId = string | null;
export type SessionId1 = string | null;
export type TargetId = string | null;
export type Type =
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
  | "error";
export type Version = 1;
export type Id3 = string;
export type Message1 = string;
export type OccurredAt = string;
export type Type1 = "connection.ready" | "ping" | "pong" | "error";
export type Version1 = 1;
export type Currency1 = string;
export type Language1 = string;
export type SubtitlesEnabled = boolean;
export type ViewerId = string;

export interface SharedContracts {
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
  stream_event: StreamEvent;
  viewer_preference: ViewerPreference;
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
  session_id: SessionId;
  state: State;
  viewer_ids: ViewerIds;
}
/**
 * Session-scoped control protocol. Sender identity is always bound to the socket.
 */
export interface SignalEvent {
  candidate: IceCandidate | null;
  code: Code;
  message: Message;
  peer_id: PeerId;
  product_id: ProductId5;
  role: Role;
  sdp: Sdp;
  sender_id: SenderId;
  session_id: SessionId1;
  snapshot: SessionSnapshot | null;
  target_id: TargetId;
  type: Type;
  version: Version;
}
export interface IceCandidate {
  candidate: Candidate;
  sdpMLineIndex: Sdpmlineindex;
  sdpMid: Sdpmid;
  usernameFragment: Usernamefragment;
}
export interface StreamEvent {
  id: Id3;
  message: Message1;
  occurred_at: OccurredAt;
  type: Type1;
  version: Version1;
}
export interface ViewerPreference {
  currency: Currency1;
  language: Language1;
  subtitles_enabled: SubtitlesEnabled;
  viewer_id: ViewerId;
}
