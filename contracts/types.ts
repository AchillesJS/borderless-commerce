/* Generated from contracts/schema.json. Do not edit. */

export type Database = "ok";
export type Status = "ok";
export type Currency = string;
export type Description = string;
export type EvidenceSources = string[];
export type Id = string;
export type Name = string;
export type PriceMinor = number;
export type Synthetic = boolean;
export type Id1 = string;
export type Language = string;
export type ProductId = string;
export type Rating = number;
export type Source = string;
export type Synthetic1 = boolean;
export type Text = string;
export type Id2 = string;
export type Message = string;
export type OccurredAt = string;
export type Type = "connection.ready" | "ping" | "pong" | "error";
export type Version = 1;
export type Currency1 = string;
export type Language1 = string;
export type SubtitlesEnabled = boolean;
export type ViewerId = string;

export interface SharedContracts {
  health: Health;
  product: Product;
  review: Review;
  stream_event: StreamEvent;
  viewer_preference: ViewerPreference;
}
export interface Health {
  database: Database;
  status: Status;
}
export interface Product {
  currency: Currency;
  description: Description;
  evidence_sources: EvidenceSources;
  id: Id;
  name: Name;
  price_minor: PriceMinor;
  synthetic: Synthetic;
  verified_facts: VerifiedFacts;
}
export interface VerifiedFacts {
  [k: string]: string;
}
export interface Review {
  id: Id1;
  language: Language;
  product_id: ProductId;
  rating: Rating;
  source: Source;
  synthetic: Synthetic1;
  text: Text;
}
export interface StreamEvent {
  id: Id2;
  message: Message;
  occurred_at: OccurredAt;
  type: Type;
  version?: Version;
}
export interface ViewerPreference {
  currency: Currency1;
  language: Language1;
  subtitles_enabled: SubtitlesEnabled;
  viewer_id: ViewerId;
}
