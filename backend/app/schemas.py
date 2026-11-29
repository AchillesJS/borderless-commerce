"""Canonical contracts. Export JSON Schema and generate TypeScript; do not duplicate manually."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Product(Contract):
    id: UUID
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(max_length=5000)
    # Integer minor units avoid binary float rounding; currency uses ISO 4217 shape.
    price_minor: int = Field(ge=0)
    currency: str = Field(pattern=r"^[A-Z]{3}$")
    verified_facts: dict[str, str]
    evidence_sources: list[str]
    synthetic: bool


class Review(Contract):
    id: UUID
    product_id: UUID
    text: str = Field(min_length=1, max_length=10000)
    language: str = Field(min_length=2, max_length=35)
    rating: int = Field(ge=1, le=5)
    source: str = Field(min_length=1)
    synthetic: bool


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


class SharedContracts(Contract):
    product: Product
    review: Review
    viewer_preference: ViewerPreference
    stream_event: StreamEvent
    health: Health
