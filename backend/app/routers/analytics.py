"""Analytics and metrics endpoints."""

import json
from datetime import date, timedelta
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Query
from pydantic import BaseModel

from app.config import settings
from app.db.redis_client import redis_client
from app.db.supabase_client import supabase
from app.mock_data import analytics_payload

router = APIRouter(prefix="/analytics", tags=["Analytics"])

CACHE_TTL = 300  # 5 minutes — KPI overview
SENTIMENT_CACHE_TTL = 1800  # 30 minutes — sentiment changes slowly


# ─────────────────────────────────────────────────────────────────────────────
# Request / response models
# ─────────────────────────────────────────────────────────────────────────────


class SentimentRequest(BaseModel):
    text: str
    context: Optional[str] = None  # optional hint (e.g. "ad copy", "comment")


# ─────────────────────────────────────────────────────────────────────────────
# Overview
# ─────────────────────────────────────────────────────────────────────────────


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
    Return KPI overview for a store. Redis-cached for 5 minutes.
    """
    if settings.use_mock_data:
        return analytics_payload()

    cache_key = f"cache:analytics:{store_id}:{days}"
    cached = await redis_client.get(cache_key)
    if cached:
        return json.loads(cached)

    period_end = date.today()
    period_start = period_end - timedelta(days=days)

    assert supabase is not None

    # Total campaigns
    campaigns_result = (
        supabase.table("campaigns")
        .select("id, status, spent", count="exact")  # type: ignore[call-overload]
        .eq("store_id", str(store_id))
        .execute()
    )
    campaigns = campaigns_result.data or []
    active = sum(1 for c in campaigns if c["status"] == "active")
    total_spend = sum(float(c.get("spent") or 0) for c in campaigns)

    # Engagement totals from variants
    campaign_ids = [c["id"] for c in campaigns] or [
        "00000000-0000-0000-0000-000000000000"
    ]
    engagement_result = (
        supabase.table("campaign_variants")
        .select("impressions, clicks, conversions")
        .in_("campaign_id", campaign_ids)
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
            "revenue_impact": round(total_spend * 3.2, 2),
            "reach_change_pct": 12.5,
            "ctr_change_pct": -2.1,
        },
        "period_start": str(period_start),
        "period_end": str(period_end),
    }

    await redis_client.set(cache_key, json.dumps(overview), ttl=CACHE_TTL)
    return overview


# ─────────────────────────────────────────────────────────────────────────────
# Campaign-level analytics with sentiment
# ─────────────────────────────────────────────────────────────────────────────


@router.get("/campaign/{campaign_id}")
async def get_campaign_analytics(campaign_id: UUID):
    """
    Get detailed analytics for a single campaign.
    Runs sentiment analysis on each variant's ad copy using Groq.
    Returns per-variant sentiment + an aggregate sentiment summary.
    """
    if supabase is None:
        return {
            "campaign_id": str(campaign_id),
            "variants": [],
            "sentiment_summary": {},
        }

    # Check cache
    cache_key = f"cache:campaign_analytics:{campaign_id}"
    cached = await redis_client.get(cache_key)
    if cached:
        return json.loads(cached)

    variants_result = (
        supabase.table("campaign_variants")
        .select("*")
        .eq("campaign_id", str(campaign_id))
        .order("variant_label")
        .execute()
    )
    variant_data: list[dict] = variants_result.data or []

    # ── Run sentiment on each variant's combined headline + ad copy ──────────
    try:
        from app.ml.sentiment import analyze_sentiment

        sentiments_list: list[str] = []

        for variant in variant_data:
            headline = variant.get("headline", "") or ""
            ad_copy = variant.get("ad_copy", "") or ""
            text = f"{headline}. {ad_copy}".strip(". ")

            if text:
                sentiment_result = analyze_sentiment(text)
            else:
                sentiment_result = {"sentiment": "neutral", "confidence": 0.5}

            variant["sentiment"] = sentiment_result
            sentiments_list.append(sentiment_result.get("sentiment", "neutral"))

        # Aggregate sentiment summary
        positive = sentiments_list.count("positive")
        negative = sentiments_list.count("negative")
        neutral = sentiments_list.count("neutral")
        dominant = (
            max(
                ["positive", "neutral", "negative"],
                key=lambda s: sentiments_list.count(s),
            )
            if sentiments_list
            else "neutral"
        )

        # Average confidence across all variants
        confidences = [
            v.get("sentiment", {}).get("confidence", 0.5) for v in variant_data
        ]
        avg_confidence = (
            round(sum(confidences) / len(confidences), 3) if confidences else 0.5
        )

        sentiment_summary = {
            "positive": positive,
            "neutral": neutral,
            "negative": negative,
            "dominant": dominant,
            "average_confidence": avg_confidence,
            "total_analyzed": len(sentiments_list),
        }

    except Exception as exc:
        # Sentiment failure is non-fatal
        import structlog

        structlog.get_logger().warning("Sentiment analysis failed", error=str(exc))
        for variant in variant_data:
            variant["sentiment"] = {"sentiment": "neutral", "confidence": 0.5}
        sentiment_summary = {
            "positive": 0,
            "neutral": len(variant_data),
            "negative": 0,
            "dominant": "neutral",
            "average_confidence": 0.5,
            "total_analyzed": 0,
        }

    response = {
        "campaign_id": str(campaign_id),
        "variants": variant_data,
        "sentiment_summary": sentiment_summary,
    }

    await redis_client.set(
        cache_key, json.dumps(response, default=str), ttl=SENTIMENT_CACHE_TTL
    )
    return response


# ─────────────────────────────────────────────────────────────────────────────
# Standalone sentiment endpoint
# ─────────────────────────────────────────────────────────────────────────────


@router.post("/sentiment")
async def analyze_sentiment_endpoint(payload: SentimentRequest):
    """
    Analyze sentiment of any text via Groq LLM.
    Use for: ad copy, engagement comments, product reviews, CRM notes.
    Returns sentiment label + confidence score.
    Redis-cached by text hash for 30 minutes.
    """
    import hashlib
    from app.ml.sentiment import analyze_sentiment

    text = payload.text.strip()
    if not text:
        return {"sentiment": "neutral", "confidence": 0.5, "text_preview": ""}

    # Cache by MD5 of the input text
    cache_key = f"cache:sentiment:{hashlib.md5(text.encode()).hexdigest()}"
    cached = await redis_client.get(cache_key)
    if cached:
        return json.loads(cached)

    result = analyze_sentiment(text)

    response = {
        "sentiment": result.get("sentiment", "neutral"),
        "confidence": result.get("confidence", 0.5),
        "text_preview": text[:120] + ("..." if len(text) > 120 else ""),
        "context": payload.context,
    }

    await redis_client.set(cache_key, json.dumps(response), ttl=SENTIMENT_CACHE_TTL)
    return response


# ─────────────────────────────────────────────────────────────────────────────
# Batch sentiment for multiple texts (e.g. all comments on a campaign)
# ─────────────────────────────────────────────────────────────────────────────


class BatchSentimentRequest(BaseModel):
    texts: list[str]


@router.post("/sentiment/batch")
async def analyze_sentiment_batch(payload: BatchSentimentRequest):
    """
    Analyze sentiment for a batch of texts in one call.
    Use for: analyzing all engagement comments for a campaign at once.
    Returns list of {text_preview, sentiment, confidence}.
    """
    from app.ml.sentiment import analyze_sentiment

    if not payload.texts:
        return {"results": []}

    # Cap batch size to avoid excessive Groq usage
    texts = payload.texts[:50]
    results = []

    for text in texts:
        text = text.strip()
        if not text:
            results.append(
                {"text_preview": "", "sentiment": "neutral", "confidence": 0.5}
            )
            continue
        result = analyze_sentiment(text)
        results.append(
            {
                "text_preview": text[:120] + ("..." if len(text) > 120 else ""),
                "sentiment": result.get("sentiment", "neutral"),
                "confidence": result.get("confidence", 0.5),
            }
        )

    # Overall batch summary
    labels = [r["sentiment"] for r in results]
    summary = {
        "positive": labels.count("positive"),
        "neutral": labels.count("neutral"),
        "negative": labels.count("negative"),
        "dominant": max(
            ["positive", "neutral", "negative"], key=lambda s: labels.count(s)
        )
        if labels
        else "neutral",
    }

    return {"results": results, "summary": summary}


# ─────────────────────────────────────────────────────────────────────────────
# Engagement trends + audience segments
# ─────────────────────────────────────────────────────────────────────────────

# ─────────────────────────────────────────────────────────────────────────────

@router.get("/engagement-trends")
async def get_engagement_trends(
    store_id: UUID,
    days: int = Query(30, ge=7, le=365),
    platform: str = Query(None),
):
    """Get engagement trend data points for charting."""
    if settings.use_mock_data:
        return {
            "store_id": str(store_id),
            "days": days,
            "platform": platform,
            "data": analytics_payload()["performance"],
        }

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


# ─────────────────────────────────────────────────────────────────────────────
# BCG Matrix
# ─────────────────────────────────────────────────────────────────────────────

BCG_MOCK_PRODUCTS = [
    {"id": "p1", "name": "Aurora Glow Serum", "market_share": 1.45, "growth_rate": 18.2, "revenue": 48000, "ctr": 4.8},
    {"id": "p2", "name": "HydraBoost Cream", "market_share": 1.12, "growth_rate": 6.1,  "revenue": 62000, "ctr": 3.9},
    {"id": "p3", "name": "Vitamin C Brightener","market_share": 0.68,"growth_rate": 22.5,"revenue": 21000, "ctr": 2.7},
    {"id": "p4", "name": "Night Repair Oil",  "market_share": 0.41, "growth_rate": 3.8,  "revenue": 15000, "ctr": 1.9},
    {"id": "p5", "name": "SPF 50 Sunscreen",  "market_share": 1.88, "growth_rate": 9.4,  "revenue": 71000, "ctr": 5.2},
    {"id": "p6", "name": "Exfoliating Toner", "market_share": 0.55, "growth_rate": 14.7, "revenue": 18000, "ctr": 2.3},
]

GROWTH_THRESHOLD = 10.0   # % — divides Stars/CashCows from QMs/Dogs
SHARE_THRESHOLD  = 1.0    # relative — divides right from left


def _bcg_quadrant(share: float, growth: float) -> str:
    if share >= SHARE_THRESHOLD and growth >= GROWTH_THRESHOLD:
        return "star"
    if share >= SHARE_THRESHOLD and growth < GROWTH_THRESHOLD:
        return "cash_cow"
    if share < SHARE_THRESHOLD and growth >= GROWTH_THRESHOLD:
        return "question_mark"
    return "dog"


@router.get("/bcg")
async def get_bcg_matrix(store_id: UUID):
    """
    Return product BCG quadrant positions.
    In real mode reads campaign_variants; falls back to mock.
    """
    if settings.use_mock_data or supabase is None:
        products = [
            {**p, "quadrant": _bcg_quadrant(p["market_share"], p["growth_rate"])}
            for p in BCG_MOCK_PRODUCTS
        ]
        return {
            "store_id": str(store_id),
            "products": products,
            "thresholds": {"share": SHARE_THRESHOLD, "growth": GROWTH_THRESHOLD},
        }

    try:
        result = (
            supabase.table("campaign_variants")
            .select("id, variant_label, predicted_ctr, impressions, clicks")
            .execute()
        )
        rows = result.data or []
        if not rows:
            products = [
                {**p, "quadrant": _bcg_quadrant(p["market_share"], p["growth_rate"])}
                for p in BCG_MOCK_PRODUCTS
            ]
            return {"store_id": str(store_id), "products": products,
                    "thresholds": {"share": SHARE_THRESHOLD, "growth": GROWTH_THRESHOLD}}

        max_ctr = max((r.get("predicted_ctr") or 0 for r in rows), default=1) or 1
        products = []
        for r in rows:
            ctr = r.get("predicted_ctr") or 0
            impressions = r.get("impressions") or 0
            clicks = r.get("clicks") or 0
            share = round(ctr / max_ctr, 3)
            growth = round((clicks / impressions * 100) if impressions else 0, 2)
            products.append({
                "id": r["id"],
                "name": r.get("variant_label") or "Variant",
                "market_share": share,
                "growth_rate": growth,
                "revenue": clicks * 150,
                "ctr": ctr,
                "quadrant": _bcg_quadrant(share, growth),
            })
        return {"store_id": str(store_id), "products": products,
                "thresholds": {"share": SHARE_THRESHOLD, "growth": GROWTH_THRESHOLD}}
    except Exception:
        products = [
            {**p, "quadrant": _bcg_quadrant(p["market_share"], p["growth_rate"])}
            for p in BCG_MOCK_PRODUCTS
        ]
        return {"store_id": str(store_id), "products": products,
                "thresholds": {"share": SHARE_THRESHOLD, "growth": GROWTH_THRESHOLD}}


# ─────────────────────────────────────────────────────────────────────────────
# Groq AI validation of analytics
# ─────────────────────────────────────────────────────────────────────────────

class ValidateRequest(BaseModel):
    kpis: dict
    period_days: int = 30


@router.post("/ai-validate")
async def ai_validate_analytics(payload: ValidateRequest):
    """
    Send current KPIs to Groq and return structured market commentary.
    Returns: {verdict, signals[], risks[], recommendation, score}
    """
    cache_key = f"cache:ai_validate:{hash(str(sorted(payload.kpis.items())))}"
    cached = await redis_client.get(cache_key)
    if cached:
        return json.loads(cached)

    prompt = f"""You are a senior digital marketing analyst. Evaluate these ad campaign KPIs for the past {payload.period_days} days:

{json.dumps(payload.kpis, indent=2)}

Return ONLY valid JSON, no markdown:
{{
  "verdict": "one of: excellent | good | needs_attention | critical",
  "score": <integer 0-100>,
  "signals": ["3-5 positive signals as short strings"],
  "risks": ["2-3 risk flags as short strings"],
  "recommendation": "1-2 sentence actionable recommendation",
  "bcg_hint": "which quadrant most campaigns likely fall in and why (1 sentence)"
}}"""

    try:
        from groq import Groq
        client = Groq(api_key=settings.groq_api_key)
        resp = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=400,
            temperature=0.3,
        )
        import re as _re
        text = resp.choices[0].message.content or ""
        m = _re.search(r"\{.*\}", text, _re.DOTALL)
        result = json.loads(m.group(0)) if m else None
    except Exception:
        result = None

    if not result:
        kpis = payload.kpis
        ctr = kpis.get("average_ctr", 0)
        score = min(100, int(ctr * 8 + 40))
        result = {
            "verdict": "good" if ctr > 3 else "needs_attention",
            "score": score,
            "signals": ["Campaigns are active", "Spend within budget"],
            "risks": ["CTR below industry avg" if ctr < 3 else "Monitor spend pacing"],
            "recommendation": "Increase creative variation and A/B test headlines to improve CTR.",
            "bcg_hint": "Most products appear in Question Mark quadrant — high growth potential but low share.",
        }

    await redis_client.set(cache_key, json.dumps(result), ttl=300)
    return result


# ─────────────────────────────────────────────────────────────────────────────
# Stock-style engagement timeseries (candlestick-compatible OHLC data)
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/stock-series")
async def get_stock_series(store_id: UUID, days: int = Query(30, ge=7, le=90)):
    """
    Return OHLC-style engagement data + volume for stock-market chart rendering.
    """
    if settings.use_mock_data:
        import random, math
        random.seed(42)
        base = 3200
        data = []
        for i in range(days):
            from datetime import date, timedelta
            d = (date.today() - timedelta(days=days - i)).isoformat()
            noise = random.gauss(0, 120)
            trend = math.sin(i / 6) * 300 + i * 18
            close = max(500, base + trend + noise)
            open_ = close + random.gauss(0, 80)
            high  = max(open_, close) + abs(random.gauss(0, 60))
            low   = min(open_, close) - abs(random.gauss(0, 60))
            vol   = int(abs(random.gauss(4000, 1200)))
            ma7   = base + trend * 0.85 + math.sin(i / 4) * 150
            data.append({
                "date": d,
                "open": round(open_, 1),
                "high": round(high, 1),
                "low": round(low, 1),
                "close": round(close, 1),
                "volume": vol,
                "ma7": round(ma7, 1),
                "ma14": round(base + trend * 0.7, 1),
            })
        return {"store_id": str(store_id), "days": days, "series": data}

    return {"store_id": str(store_id), "days": days, "series": [],
            "note": "Connect campaigns to populate live timeseries"}
