from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime


class KPIOverview(BaseModel):
    total_campaigns: int
    active_campaigns: int
    total_reach: int
    average_ctr: float
    total_spend: float
    revenue_impact: float
    reach_change_pct: float
    ctr_change_pct: float


class EngagementDataPoint(BaseModel):
    date: date
    impressions: int
    clicks: int
    conversions: int
    platform: Optional[str] = None


class AudienceSegment(BaseModel):
    label: str
    value: int
    percentage: float


class AnalyticsOverviewResponse(BaseModel):
    kpis: KPIOverview
    engagement_trend: list[EngagementDataPoint]
    audience_segments: list[AudienceSegment]
    period_start: date
    period_end: date
