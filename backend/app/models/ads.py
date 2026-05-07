from pydantic import BaseModel
from typing import Optional
from uuid import UUID


class AdGenerateRequest(BaseModel):
    store_id: UUID
    product_id: UUID
    platforms: list[str]
    tone: str = "professional"       # professional, casual, urgent, playful
    brand_voice: Optional[str] = None
    num_variants: int = 3


class AdVariant(BaseModel):
    variant_label: str
    ad_copy: str
    headline: str
    cta_text: str
    predicted_ctr: Optional[float] = None


class AdGenerateResponse(BaseModel):
    product_id: UUID
    variants: list[AdVariant]
    image_url: Optional[str] = None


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

