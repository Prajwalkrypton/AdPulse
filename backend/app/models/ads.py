from typing import Optional
from uuid import UUID

from pydantic import BaseModel


class AdGenerateRequest(BaseModel):
    store_id: Optional[UUID] = None
    product_id: UUID
    platforms: list[str] = ["instagram"]
    tone: str = "professional"  # professional, casual, urgent, playful
    brand_voice: Optional[str] = None
    num_variants: int = 3
    campaign_id: Optional[UUID] = None


class AdVariant(BaseModel):
    variant_label: str
    ad_copy: str
    headline: str
    cta_text: str
    predicted_ctr: Optional[float] = None
    image_url: Optional[str] = None
    voiceover_url: Optional[str] = None


class AdGenerateResponse(BaseModel):
    product_id: UUID
    variants: list[AdVariant]
    image_url: Optional[str] = None
    sentiment: Optional[dict] = None
    source: Optional[str] = None
    status: Optional[dict] = None


class AdGenerateData(BaseModel):
    ad_copy: dict
    sentiment: dict
    creative_score: int
    image_url: str
    variants: list[AdVariant]
    status: dict


class AdGenerateMeta(BaseModel):
    source: str
    timestamp: str
    latency: str


class AdGenerateMvpResponse(BaseModel):
    success: bool
    data: AdGenerateData
    meta: AdGenerateMeta


class VoiceoverRequest(BaseModel):
    script: str
    voice: str = "en-US-Neural2-F"  # Google TTS voice name
    speaking_rate: float = 1.0


class VoiceoverResponse(BaseModel):
    audio_url: str
    duration_seconds: Optional[float] = None


class AdPreviewRequest(BaseModel):
    campaign_variant_id: UUID
    platforms: list[str]


class AdPreviewResponse(BaseModel):
    platform: str
    preview_data: dict   # platform-specific preview structure


class SocialPublishRequest(BaseModel):
    ad_id: str
    platform: str = "twitter"

