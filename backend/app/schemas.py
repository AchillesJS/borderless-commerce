"""Canonical contracts. Export JSON Schema and generate TypeScript; do not duplicate manually."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.currency import CURRENCY_CODES


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", json_schema_serialization_defaults_required=True)


class Product(Contract):
    id: UUID
    # Primary display values retained for TASK-001 compatibility.
    name: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    localized_names: dict[str, str] = Field(default_factory=dict)
    localized_descriptions: dict[str, str] = Field(default_factory=dict)
    country_of_origin: str | None = None
    region_of_origin: str | None = None
    category: str | None = None
    manufacturer: str | None = None
    brand: str | None = None
    packaging: str | None = None
    quantity: str | None = None
    price_minor: int | None = Field(default=None, ge=0, strict=True)
    currency: str | None = None
    characteristics: dict[str, str] = Field(default_factory=dict)
    usage_instructions: dict[str, str] = Field(default_factory=dict)
    media_assets: list[str] = Field(default_factory=list)
    evidence_ids: list[UUID] = Field(default_factory=list)
    # Retained verbatim for legacy records, not automatically trusted/verified.
    verified_facts: dict[str, str] = Field(default_factory=dict)
    evidence_sources: list[str] = Field(default_factory=list)
    synthetic: bool = Field(strict=True)

    @field_validator("currency")
    @classmethod
    def valid_currency(cls, value):
        if value is not None and value not in CURRENCY_CODES:
            raise ValueError("Expected an active ISO 4217 code from the bundled snapshot")
        return value

    @field_validator("localized_names", "localized_descriptions", "usage_instructions")
    @classmethod
    def nonempty_localizations(cls, value):
        if any(not language.strip() or not text.strip() for language, text in value.items()):
            raise ValueError("Localization keys and values must be nonempty")
        return value

    @model_validator(mode="after")
    def price_has_currency(self):
        if self.price_minor is not None and self.currency is None:
            raise ValueError("Known prices require currency; use null for unknown price")
        return self


class ProductEvidence(Contract):
    id: UUID
    product_id: UUID
    source_type: Literal["web", "document", "manufacturer", "organizer", "other"]
    source_title: str = Field(min_length=1, max_length=500)
    source_reference: str = Field(min_length=1, max_length=2000)
    factual_statement: str = Field(min_length=1, max_length=10000)
    retrieval_date: date | None
    verification_status: Literal["unverified", "verified", "rejected"] = "unverified"
    verification_notes: str | None = None
    synthetic: bool = Field(strict=True)

    @model_validator(mode="after")
    def verification_explained(self):
        if self.verification_status != "unverified" and not (
            self.verification_notes and self.verification_notes.strip()
        ):
            raise ValueError("Verified/rejected evidence requires verification notes")
        return self


class CulturalKnowledge(Contract):
    product_id: UUID
    country: str | None = None
    region: str | None = None
    cultural_context: str | None = None
    origin_story: str | None = None
    production_process: str | None = None
    evidence_ids: list[UUID] = Field(default_factory=list)


class ProductCompliance(Contract):
    product_id: UUID
    eligibility_status: Literal["unknown", "eligible", "ineligible"] = "unknown"
    organizer_approval_status: Literal["unknown", "pending", "approved", "rejected"] = "unknown"
    zero_tariff_status: Literal["unknown", "eligible", "ineligible"] = "unknown"
    customs_status: Literal["unknown", "compliant", "noncompliant"] = "unknown"
    evidence_ids: list[UUID] = Field(default_factory=list)
    verification_notes: str | None = None

    @model_validator(mode="after")
    def decisions_need_support(self):
        statuses = (
            self.eligibility_status,
            self.organizer_approval_status,
            self.zero_tariff_status,
            self.customs_status,
        )
        if any(status not in ("unknown", "pending") for status in statuses):
            if not self.evidence_ids or not (
                self.verification_notes and self.verification_notes.strip()
            ):
                raise ValueError("Compliance decisions require evidence and verification notes")
        return self


class Review(Contract):
    id: UUID
    product_id: UUID
    text: str = Field(min_length=1, max_length=10000)
    language: str = Field(min_length=2, max_length=35)
    rating: int | None = Field(default=None, ge=1, le=5, strict=True)
    source: str = Field(min_length=1, max_length=2000)
    publication_date: date | None = None
    synthetic: bool = Field(strict=True)


class ImportResult(Contract):
    imported: int
    ids: list[UUID]


class ProductSummary(Contract):
    product: Product
    compliance: ProductCompliance
    review_count: int


class ProductDetail(ProductSummary):
    evidence: list[ProductEvidence]
    culture: CulturalKnowledge


class ViewerPreference(Contract):
    viewer_id: UUID
    language: str = Field(min_length=2, max_length=35)
    currency: str = Field(pattern=r"^[A-Z]{3}$")
    subtitles_enabled: bool


class StreamEvent(Contract):
    version: Literal[1] = 1
    type: Literal["connection.ready", "ping", "pong", "error"]
    id: UUID
    occurred_at: datetime
    message: str = Field(max_length=500)


class Health(Contract):
    status: Literal["ok"]
    database: Literal["ok"]


class SessionSnapshot(Contract):
    session_id: UUID
    state: Literal["starting", "live", "stopping", "ended", "error"]
    seller_id: UUID
    viewer_ids: list[UUID]
    product_id: UUID | None


class IceCandidate(Contract):
    candidate: str = Field(max_length=4096)
    sdpMid: str | None = None
    sdpMLineIndex: int | None = Field(default=None, ge=0, le=32)
    usernameFragment: str | None = Field(default=None, max_length=256)


class AudioMetadata(Contract):
    session_id: UUID
    generation: int = Field(ge=0, strict=True)
    sequence: int = Field(ge=0, strict=True)
    capture_start_ms: float = Field(ge=0, le=86400000, allow_inf_nan=False)
    capture_end_ms: float = Field(ge=0, le=86400000, allow_inf_nan=False)
    capture_origin_unix_ms: float = Field(ge=0, le=4102444800000, allow_inf_nan=False)
    sample_rate: Literal[16000]
    encoding: Literal["pcm_s16le"]

    @model_validator(mode="after")
    def duration(self):
        if not 20 <= self.capture_end_ms - self.capture_start_ms <= 500:
            raise ValueError("Audio packet must contain 20–500 ms")
        return self


class SpeechBind(Contract):
    session_id: UUID
    peer_id: UUID
    capability: str = Field(min_length=32, max_length=128)
    generation: int = Field(ge=0, strict=True)


class AudioReply(Contract):
    type: Literal["bound", "ack", "error"]
    generation: int | None = Field(default=None, ge=0)
    sequence: int | None = Field(default=None, ge=0)
    message: str | None = Field(default=None, max_length=300)

    @model_validator(mode="after")
    def required_reply_field(self):
        key = {"bound": "generation", "ack": "sequence", "error": "message"}[self.type]
        if getattr(self, key) is None:
            raise ValueError("Missing audio reply field")
        return self


class SpeechControl(Contract):
    enabled: bool = Field(strict=True)
    muted: bool = Field(strict=True)
    source_language: Literal["en"] = "en"


class SubtitlePreference(Contract):
    language: Literal["en", "zh-CN"] = "en"
    enabled: bool = True
    include_original: bool = False
    revision: int = Field(default=0, ge=0, strict=True)


class TranscriptSegment(Contract):
    segment_id: UUID
    session_id: UUID
    generation: int
    sequence: int
    source_language: Literal["en"] = "en"
    text: str = Field(min_length=1, max_length=4000)
    capture_start_ms: float
    capture_end_ms: float
    final: Literal[True] = True
    capture_end_unix_ms: float
    recognized_at: datetime
    recognition_ms: float


class TranslationSegment(Contract):
    segment_id: UUID
    session_id: UUID
    generation: int
    sequence: int
    source_language: Literal["en"] = "en"
    target_language: Literal["en", "zh-CN"]
    translated_text: str = Field(min_length=1, max_length=4000)
    capture_start_ms: float
    capture_end_ms: float
    capture_end_unix_ms: float
    translated_at: datetime
    translation_ms: float
    final: Literal[True] = True
    provider: str


class SpeechStatus(Contract):
    state: Literal["disabled", "initializing", "ready", "processing", "degraded", "error"]
    message: str = Field(max_length=500)
    queue_depth: int
    targets: list[Literal["en", "zh-CN"]]
    provider: str
    load_ms: float | None = None
    warmup_ms: float | None = None


class SpeechEvent(Contract):
    type: Literal["status", "transcript", "subtitle", "clear"]
    session_id: UUID
    generation: int
    preference_revision: int | None = None
    status: SpeechStatus | None = None
    transcript: TranscriptSegment | None = None
    translation: TranslationSegment | None = None

    @model_validator(mode="after")
    def event_payload(self):
        key = {"status": "status", "transcript": "transcript", "subtitle": "translation"}.get(
            self.type
        )
        if key and getattr(self, key) is None:
            raise ValueError("Missing speech event payload")
        for segment in (self.transcript, self.translation):
            if segment and (
                segment.session_id != self.session_id or segment.generation != self.generation
            ):
                raise ValueError("Speech event session/generation mismatch")
        return self


class SignalEvent(Contract):
    """Session-scoped control protocol. Sender identity is always bound to the socket."""

    version: Literal[1] = 1
    type: Literal[
        "register",
        "registered",
        "snapshot",
        "offer",
        "answer",
        "ice",
        "product",
        "live",
        "leave",
        "end",
        "heartbeat",
        "error",
        "speech.control",
        "speech.preference",
        "speech",
    ]
    peer_id: UUID | None = None
    session_id: UUID | None = None
    role: Literal["seller", "viewer"] | None = None
    target_id: UUID | None = None
    sender_id: UUID | None = None
    sdp: str | None = Field(default=None, max_length=98304)
    candidate: IceCandidate | None = None
    product_id: UUID | None = None
    snapshot: SessionSnapshot | None = None
    speech_capability: str | None = Field(default=None, max_length=128)
    speech_control: SpeechControl | None = None
    speech_preference: SubtitlePreference | None = None
    speech_event: SpeechEvent | None = None
    code: str | None = Field(default=None, max_length=80)
    message: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def signal_payload(self):
        required = {
            "register": ("peer_id", "role"),
            "registered": ("peer_id", "snapshot"),
            "snapshot": ("snapshot",),
            "offer": ("target_id", "sdp"),
            "answer": ("target_id", "sdp"),
            "ice": ("target_id", "candidate"),
            "error": ("code", "message"),
            "speech.control": ("speech_control",),
            "speech.preference": ("speech_preference",),
            "speech": ("speech_event",),
        }
        if any(getattr(self, field) is None for field in required.get(self.type, ())):
            raise ValueError("Missing fields for signaling event type")
        if self.type in ("offer", "answer") and not self.sdp.strip():
            raise ValueError("SDP must be nonempty")
        if self.type == "register" and self.role == "viewer" and self.session_id is None:
            raise ValueError("Viewers require session_id")
        if self.type == "register" and self.role == "seller" and self.session_id is not None:
            raise ValueError("Sellers create a new session")
        return self


class SharedContracts(Contract):
    product: Product
    review: Review
    viewer_preference: ViewerPreference
    stream_event: StreamEvent
    health: Health
    evidence: ProductEvidence
    culture: CulturalKnowledge
    compliance: ProductCompliance
    product_summary: ProductSummary
    product_detail: ProductDetail
    import_result: ImportResult
    signal_event: SignalEvent
    session_snapshot: SessionSnapshot
    audio_metadata: AudioMetadata
    speech_bind: SpeechBind
    speech_control: SpeechControl
    subtitle_preference: SubtitlePreference
    transcript_segment: TranscriptSegment
    translation_segment: TranslationSegment
    speech_status: SpeechStatus
    speech_event: SpeechEvent
    audio_reply: AudioReply
