"""Canonical contracts. Export JSON Schema and generate TypeScript; do not duplicate manually."""

from datetime import date, datetime, timezone
from typing import Literal
from decimal import Decimal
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


RetailCurrency = Literal["CNY", "USD", "RUB", "EUR", "JPY", "KWD"]


class ViewerPreference(Contract):
    viewer_id: UUID
    language: str = Field(min_length=2, max_length=35)
    currency: RetailCurrency
    subtitles_enabled: bool
    display_language: Literal["en", "zh-CN"] = "zh-CN"
    revision: int = Field(default=0, ge=0, strict=True)


class CurrencyMetadata(Contract):
    code: RetailCurrency
    exponent: int
    source_title: str
    source_reference: str
    publication_date: date


class ExchangeRate(Contract):
    base_currency: RetailCurrency
    quote_currency: RetailCurrency
    rate: str = Field(pattern=r"^[0-9]{1,13}(\.[0-9]{1,18})?$", max_length=32)

    @model_validator(mode="after")
    def positive_rate(self):
        if not Decimal("0.000000000001") <= Decimal(self.rate) <= Decimal("1000000000000"):
            raise ValueError("Rate must be positive and within supported precision bounds")
        if self.base_currency == self.quote_currency:
            raise ValueError("Self rates are unnecessary and rejected")
        return self


class ExchangeRateSnapshot(Contract):
    id: UUID
    shared_base_currency: RetailCurrency
    effective_at: datetime
    retrieved_at: datetime
    source_title: str = Field(min_length=1, max_length=300)
    source_reference: str = Field(min_length=1, max_length=2000)
    synthetic: bool = Field(strict=True)
    verification_status: Literal["unverified", "verified", "rejected"] = "unverified"
    verification_notes: str | None = Field(default=None, max_length=4000)
    rates: list[ExchangeRate] = Field(min_length=1, max_length=32)

    @model_validator(mode="after")
    def consistent_snapshot(self):
        if not self.source_title.strip() or not self.source_reference.strip():
            raise ValueError("Rate source title and reference must not be blank")
        for value in (self.effective_at, self.retrieved_at):
            if value.tzinfo is None or value.utcoffset() is None:
                raise ValueError("Rate dates must include timezone")
        if self.effective_at > self.retrieved_at or self.retrieved_at > datetime.now(timezone.utc):
            raise ValueError("Rate dates are inconsistent or in the future")
        if self.verification_status == "verified" and not (
            self.verification_notes and self.verification_notes.strip()
        ):
            raise ValueError("Verified snapshots require manual verification notes")
        pairs = set()
        for rate in self.rates:
            pair = tuple(sorted((rate.base_currency, rate.quote_currency)))
            if pair in pairs or self.shared_base_currency not in pair:
                raise ValueError("Use unique pairs forming a star around the declared shared base")
            pairs.add(pair)
        return self


class Money(Contract):
    currency: str
    minor_units: str = Field(pattern=r"^[0-9]+$")
    exponent: int | None
    formatted: str


class RateUse(Contract):
    snapshot_id: UUID
    base_currency: RetailCurrency
    quote_currency: RetailCurrency
    rate: str
    inverse: bool
    effective_at: datetime
    retrieved_at: datetime
    source_title: str
    source_reference: str
    synthetic: bool
    verification_status: Literal["unverified", "verified", "rejected"]


class PriceQuote(Contract):
    product_id: UUID
    product_revision: str
    quantity: int
    target_currency: RetailCurrency
    status: Literal[
        "canonical", "estimated", "unknown_price", "unavailable_rate", "unsupported_currency"
    ]
    original_unit: Money | None
    original_total: Money | None
    estimated_unit: Money | None
    estimated_total: Money | None
    rate_snapshot_id: UUID | None
    rates: list[RateUse]
    stale: bool
    synthetic_rate: bool
    warning: str | None
    rounding: Literal["ROUND_HALF_UP on target totals after canonical quantity multiplication"] = (
        "ROUND_HALF_UP on target totals after canonical quantity multiplication"
    )


class LocalizedText(Contract):
    text: str | None
    requested_language: Literal["en", "zh-CN"]
    used_language: str | None
    fallback: bool


class LocalizedProduct(Contract):
    detail: ProductDetail
    name: LocalizedText
    description: LocalizedText
    image_url: str | None
    price: PriceQuote


class SimulatedPurchaseRequest(Contract):
    request_id: UUID
    product_id: UUID
    quantity: int = Field(ge=1, le=99, strict=True)
    currency: RetailCurrency
    product_revision: str = Field(pattern=r"^[a-f0-9]{64}$")
    rate_snapshot_id: UUID | None


class SimulatedPurchase(Contract):
    request_id: UUID
    session_id: UUID
    viewer_id: UUID
    product_id: UUID
    quantity: int
    created_at: datetime
    simulation: Literal[True] = True
    payment_occurred: Literal[False] = False
    price: PriceQuote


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


Sentiment = Literal["positive", "neutral", "negative", "uncertain"]
CommerceTopic = Literal[
    "quality",
    "price",
    "packaging",
    "delivery",
    "usage",
    "taste",
    "design",
    "service",
    "origin",
    "other",
]
FindingKind = Literal[
    "neutral",
    "aspect",
    "positive",
    "negative",
    "need",
    "motivation",
    "objection",
    "question",
    "scenario",
]


class ReviewFinding(Contract):
    kind: FindingKind
    topic: CommerceTopic
    excerpt: str = Field(min_length=2, max_length=200)
    interpretation: str = Field(min_length=1, max_length=300)


class ReviewInterpretation(Contract):
    sentiment: Sentiment
    findings: list[ReviewFinding] = Field(max_length=10)


class ReviewObservation(ReviewInterpretation):
    review_id: UUID
    processing_ms: float


class ReviewExcerpt(Contract):
    review_id: UUID
    text: str


class ReviewInsight(Contract):
    kind: FindingKind
    topic: CommerceTopic
    review_ids: list[UUID]
    supporting_count: int
    sample_size: int
    proportion_basis_points: int
    excerpts: list[ReviewExcerpt]
    interpretations: list[str]
    recommendation: str
    limitation: str


class AnalysisReport(Contract):
    id: UUID
    product_id: UUID
    dataset_fingerprint: str
    analyzed_at: datetime
    provider: str
    analysis_version: str
    synthetic: bool
    sample_size: int
    sentiment: Sentiment
    distribution: dict[str, int]
    aspect_counts: dict[str, int]
    reviews: list[Review]
    observations: list[ReviewObservation]
    insights: list[ReviewInsight]
    limitations: list[str]


class CommerceReadiness(Contract):
    provider: str
    model_present: bool
    initialized: bool
    pending_calls: int
    load_ms: float | None


class AnalysisStatus(Contract):
    id: UUID
    product_id: UUID
    state: Literal["queued", "running", "complete", "error", "stale"]
    completed: int
    total: int
    error: str | None = None
    report: AnalysisReport | None = None


class QuestionMeaning(Contract):
    topics: list[CommerceTopic] = Field(min_length=1, max_length=3)
    intent: Literal["product_question", "objection", "other"]
    keywords: list[str] = Field(max_length=6)

    @field_validator("keywords")
    @classmethod
    def bounded_keywords(cls, values):
        if any(not v.strip() or len(v) > 60 for v in values):
            raise ValueError("Question keywords must be bounded and nonempty")
        return values


class TextTranslation(Contract):
    translated_text: str = Field(min_length=1, max_length=1200)


class EvidenceQuote(Contract):
    evidence_id: UUID
    text: str
    source_title: str
    source_reference: str
    synthetic: bool


class CopilotRequest(Contract):
    product_id: UUID
    question: str = Field(min_length=1, max_length=600)
    language: Literal["en", "zh-CN"] = "en"
    context: list[str] = Field(default_factory=list, max_length=6)

    @field_validator("question")
    @classmethod
    def actual_question(cls, value):
        if not value.strip():
            raise ValueError("Question cannot be blank")
        return value

    @field_validator("context")
    @classmethod
    def bounded_context(cls, value):
        if any(len(v) > 600 for v in value):
            raise ValueError("Context messages must be bounded")
        return value


class CopilotSuggestion(Contract):
    id: UUID
    product_id: UUID
    question: str
    translated_question: str | None
    interpretation: QuestionMeaning
    interpretation_method: Literal["model", "safety_policy"]
    facts: list[EvidenceQuote]
    review_insights: list[ReviewInsight]
    cultural_knowledge: CulturalKnowledge
    product_compliance: ProductCompliance
    suggested_reply: str
    missing_information: list[str]
    talking_points: list[str]
    generated_at: datetime
    provider: str
    synthetic: bool
    grounding: Literal["related_verified_evidence", "insufficient_information"]
    analysis_fingerprint: str | None
    limitations: list[str]


class ChatInput(Contract):
    id: UUID
    text: str = Field(min_length=1, max_length=600)
    language: Literal["en", "zh-CN"]
    reply_to: UUID | None = None

    @field_validator("text")
    @classmethod
    def nonblank_text(cls, value):
        if not value.strip():
            raise ValueError("Message cannot be blank")
        return value


class ChatMessage(Contract):
    id: UUID
    session_id: UUID
    sender_id: UUID
    role: Literal["seller", "viewer"]
    viewer_id: UUID
    product_id: UUID | None
    text: str
    language: Literal["en", "zh-CN"]
    reply_to: UUID | None
    created_at: datetime
    target_language: Literal["en", "zh-CN"]
    translated_text: str | None = None
    translation_status: Literal["pending", "ready", "unchanged", "error"] = "pending"
    translation_error: str | None = None
    translation_ms: float | None = None
    topics: list[CommerceTopic] = Field(default_factory=list)
    intent: Literal["product_question", "objection", "other"] | None = None
    classification_status: Literal["pending", "ready", "error", "not_applicable"] = "pending"


class LiveQuestionInsights(Contract):
    session_id: UUID
    retained_message_count: int
    viewer_message_count: int
    viewer_question_count: int
    classified_count: int
    topic_counts: dict[str, int]
    suggested_topics: list[str]
    limitation: str


class ChatUpdate(Contract):
    session_id: UUID
    messages: list[ChatMessage] = Field(max_length=20)
    insights: LiveQuestionInsights | None = None


class PrizeDraw(Contract):
    id: UUID
    session_id: UUID
    state: Literal["open", "closed"]
    participant_ids: list[UUID] = Field(default_factory=list, max_length=3)
    winner_id: UUID | None = None
    simulated: Literal[True] = True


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
        "viewer.preference",
        "viewer.preference.updated",
        "commerce.purchase",
        "commerce.receipt",
        "chat.send",
        "chat.update",
        "draw.start",
        "draw.join",
        "draw.close",
        "draw.update",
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
    viewer_preference: ViewerPreference | None = None
    purchase_request: SimulatedPurchaseRequest | None = None
    purchase_receipt: SimulatedPurchase | None = None
    code: str | None = Field(default=None, max_length=80)
    message: str | None = Field(default=None, max_length=500)

    draw_id: UUID | None = None
    draw: PrizeDraw | None = None
    chat_input: ChatInput | None = None
    chat_update: ChatUpdate | None = None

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
            "viewer.preference": ("viewer_preference",),
            "viewer.preference.updated": ("viewer_preference",),
            "commerce.purchase": ("purchase_request",),
            "commerce.receipt": ("purchase_receipt",),
            "draw.join": ("draw_id",),
            "draw.close": ("draw_id",),
            "draw.update": ("draw",),
            "chat.send": ("chat_input",),
            "chat.update": ("chat_update",),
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
    currency_metadata: CurrencyMetadata
    exchange_rate: ExchangeRate
    exchange_rate_snapshot: ExchangeRateSnapshot
    money: Money
    rate_use: RateUse
    price_quote: PriceQuote
    localized_product: LocalizedProduct
    simulated_purchase_request: SimulatedPurchaseRequest
    simulated_purchase: SimulatedPurchase
    review_interpretation: ReviewInterpretation
    analysis_report: AnalysisReport
    commerce_readiness: CommerceReadiness
    analysis_status: AnalysisStatus
    copilot_request: CopilotRequest
    copilot_suggestion: CopilotSuggestion
    question_meaning: QuestionMeaning
    text_translation: TextTranslation
    chat_input: ChatInput
    chat_message: ChatMessage
    chat_update: ChatUpdate
