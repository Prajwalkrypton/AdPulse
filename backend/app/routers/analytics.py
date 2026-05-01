"""Analytics and metrics endpoints."""
from fastapi import APIRouter, Query
from uuid import UUID
from datetime import date, timedelta
import json
from app.db.supabase_client import supabase
from app.db.redis_client import redis_client
from app.config import settings
from app.mock_data import analytics_payload

router = APIRouter(prefix="/analytics", tags=["Analytics"])

CACHE_TTL = 300  # 5 minutes


@router.get("")
async def get_analytics(store_id: UUID, days: int = Query(30, ge=1, le=365)):
    """Frontend-friendly analytics endpoint for TanStack Query hooks."""
    return await get_analytics_overview(store_id=store_id, days=days)


@router.get("/overview")
async def get_analytics_overview(
    store_id: UUID,
    days: int = Query(30, ge=1, le=365),
):
    """
    Return KPI overview for a store.
    Results are cached in Redis for 5 minutes.
    """
    if settings.use_mock_data:
        return analytics_payload()

    cache_key = f"cache:analytics:{store_id}:{days}"
    cached = await redis_client.get(cache_key)
    if cached:
        return json.loads(cached)

    period_end = date.today()
    period_start = period_end - timedelta(days=days)

    # Total campaigns
    assert supabase is not None
    campaigns_result = (
        supabase.table("campaigns")
        .select("id, status, spent", count="exact")
        .eq("store_id", str(store_id))
        .execute()
    )
    campaigns = campaigns_result.data or []
    active = sum(1 for c in campaigns if c["status"] == "active")
    total_spend = sum(float(c.get("spent") or 0) for c in campaigns)

    # Engagement totals from variants
    engagement_result = (
        supabase.table("campaign_variants")
        .select("impressions, clicks, conversions")
        .in_("campaign_id", [c["id"] for c in campaigns] or ["00000000-0000-0000-0000-000000000000"])
        .execute()
    )
    variants = engagement_result.data or []
    total_impressions = sum(v.get("impressions", 0) for v in variants)
    total_clicks = sum(v.get("clicks", 0) for v in variants)
    avg_ctr = (total_clicks / total_impressions * 100) if total_impressions else 0

    overview = {
        "kpis": {
            "total_campaigns": len(campaigns),
            "active_campaigns": active,
            "total_reach": total_impressions,
            "average_ctr": round(avg_ctr, 2),
            "total_spend": round(total_spend, 2),
            "revenue_impact": round(total_spend * 3.2, 2),  # mock ROAS * spend
            "reach_change_pct": 12.5,    # placeholder until trend calc implemented
            "ctr_change_pct": -2.1,
        },
        "period_start": str(period_start),
        "period_end": str(period_end),
    }

    await redis_client.set(cache_key, json.dumps(overview), ttl=CACHE_TTL)
    return overview


@router.get("/campaign/{campaign_id}")
async def get_campaign_analytics(campaign_id: UUID):
    """Get detailed analytics for a single campaign."""
    variants = (
        supabase.table("campaign_variants")
        .select("*")
        .eq("campaign_id", str(campaign_id))
        .execute()
    )
    return {"campaign_id": str(campaign_id), "variants": variants.data or []}


@router.get("/engagement-trends")
async def get_engagement_trends(
    store_id: UUID,
    days: int = Query(30, ge=7, le=365),
    platform: str = Query(None),
):
    """Get engagement trend data points for charting."""
    if settings.use_mock_data:
        return {"store_id": str(store_id), "days": days, "platform": platform, "data": analytics_payload()["performance"]}

    # TODO: Join through posts → engagements table in Phase 3
    # For now returns structured mock data
    return {
        "store_id": str(store_id),
        "days": days,
        "platform": platform,
        "data": [],
        "note": "Live data available after social accounts are connected and campaigns published",
    }


@router.get("/audience-segments")
async def get_audience_segments(store_id: UUID):
    """Get audience segmentation breakdown."""
    if settings.use_mock_data:
        return {"store_id": str(store_id), "segments": analytics_payload()["audience"]}

    return {
        "store_id": str(store_id),
        "segments": [],
        "note": "Audience data populated after campaign insights are synced",
    }
