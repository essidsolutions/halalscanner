from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ProductCreate(BaseModel):
    gtin: str = Field(min_length=8, max_length=14)
    market: str | None = Field(default=None, max_length=16)
    name: str | None = None
    brand: str | None = None
    ingredients_original: str | None = None
    source: str = "manual"


class ProductOut(BaseModel):
    gtin: str
    market: str | None
    name: str | None
    brand: str | None
    status: Literal["certified", "halal", "haram", "doubtful", "unknown", "not_found", "network_error"]
    reasons: list[str]
    sources_checked: list[str]

    model_config = {"from_attributes": True}


class SubmissionCreate(BaseModel):
    gtin: str = Field(min_length=8, max_length=14)
    name: str | None = None
    brand: str | None = None
    ingredients_original: str | None = None
    image_url: str | None = None
    market: str | None = Field(default=None, max_length=16)
    correction_gtin: str | None = Field(default=None, max_length=14)
    source_type: Literal["missing", "correction"] = "missing"
