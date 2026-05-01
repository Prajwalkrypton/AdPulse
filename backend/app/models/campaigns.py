from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from uuid import UUID


class TargetAudience(BaseModel):
    age_min: Optional[int] = 18
    age_max: Optional[int] = 65
    locations: Optional[list[str]] = []
    interests: Optional[list[str]] = []
    genders: Optional[list[str]] = []


class CampaignCreate(BaseModel):
    store_id: UUID
    name: str = Field(min_length=1, max_length=200)
    objective: str = Field(pattern="^(awareness|engagement|conversion|traffic)$")
    platforms: list[str]
    budget: Optional[float] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    target_audience: Optional[TargetAudience] = None


class CampaignUpdate(BaseModel):
    name: Optional[str] = None
    status: Optional[str] = None
    budget: Optional[float] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    target_audience: Optional[TargetAudience] = None


class CampaignResponse(BaseModel):
    id: UUID
    store_id: UUID
    name: str
    objective: str
    status: str
    platforms: list[str]
    budget: Optional[float]
    spent: float
    start_date: Optional[datetime]
    end_date: Optional[datetime]
    target_audience: Optional[dict]
    created_at: datetime
    updated_at: datetime


class VariantResponse(BaseModel):
    id: UUID
    campaign_id: UUID
    variant_label: str
    ad_copy: str
    headline: Optional[str]
    cta_text: Optional[str]
    image_url: Optional[str]
    voiceover_url: Optional[str]
    predicted_ctr: Optional[float]
    actual_ctr: Optional[float]
    impressions: int
    clicks: int
    conversions: int
    is_winner: bool
    created_at: datetime
