"""ML recommendation endpoints."""

import json
from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.config import settings
from app.db.redis_client import redis_client
from app.db.supabase_client import supabase
from app.ml.recommender import generate_recommendations
from app.mock_data import RECOMMENDATIONS

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])

CACHE_TTL = 900  # 15 minutes


@router.get("/{store_id}")
async def get_recommendations(store_id: UUID):
    """Fetch ML-generated recommendations for a store (cached)."""
    if settings.use_mock_data:
        return {
            "store_id": str(store_id),
            "items": RECOMMENDATIONS,
            "recommendations": RECOMMENDATIONS,
        }

    cache_key = f"cache:recommendations:{store_id}"
    cached = await redis_client.get(cache_key)
    if cached:
        return json.loads(cached)

    assert supabase is not None
    result = (
        supabase.table("recommendations")
        .select("*")
        .eq("store_id", str(store_id))
        .is_("is_accepted", None)
        .order("generated_at", desc=True)
        .limit(10)
        .execute()
    )

    if not result.data:
        # No recommendations in DB — generate fresh ones
        try:
            fresh = await generate_recommendations(str(store_id), limit=5)
            items = fresh
        except Exception:
            items = []
    else:
        items = result.data

    data = {"store_id": str(store_id), "recommendations": items}
    await redis_client.set(cache_key, json.dumps(data, default=str), ttl=CACHE_TTL)
    return data


@router.post("/{recommendation_id}/accept")
async def accept_recommendation(recommendation_id: UUID):
    """Mark a recommendation as accepted and trigger the suggested action."""
    if settings.use_mock_data:
        return {"success": True, "recommendation_id": str(recommendation_id)}

    assert supabase is not None
    result = (
        supabase.table("recommendations")
        .update({"is_accepted": True})
        .eq("id", str(recommendation_id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Recommendation not found")
    return {"success": True, "recommendation_id": str(recommendation_id)}


@router.post("/{recommendation_id}/dismiss")
async def dismiss_recommendation(recommendation_id: UUID):
    """Mark a recommendation as dismissed."""
    if settings.use_mock_data:
        return {"success": True, "recommendation_id": str(recommendation_id)}

    assert supabase is not None
    result = (
        supabase.table("recommendations")
        .update({"is_accepted": False})
        .eq("id", str(recommendation_id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Recommendation not found")
    return {"success": True, "recommendation_id": str(recommendation_id)}


@router.get("/product-context")
async def get_product_context(
    product_id: str,
    store_id: str,
    query: str = "Generate an effective ad campaign",
):
    """
    Phase 2: Retrieve KG-derived brand context for a product.
    Used by Ad Studio to enrich ad generation with brand knowledge.
    Returns: brand_voice, key_features, target_audience, unique_selling_points,
             competitor_insights, suggested_tone, raw_chunks
    """
    if settings.use_mock_data:
        return {
            "brand_voice": "Brand voice: premium, radiant, clean, gentle. Key taglines: Glow from within; Radiance redefined.",
            "key_features": ["Vitamin C 20%", "Hyaluronic Acid", "SPF 30", "Niacinamide", "Retinol 0.5%"],
            "target_audience": "Women 25-40, skincare enthusiasts who value clean beauty",
            "unique_selling_points": ["Cruelty-free certified", "Vegan formula", "Dermatologist tested", "No parabens"],
            "competitor_insights": ["The Ordinary", "Paula's Choice"],
            "suggested_tone": "luxury",
            "raw_chunks": [
                "Aurora Glow Serum delivers visibly brighter skin in just 7 days with our patented Vitamin C complex..."
            ],
            "has_knowledge_base": True,
            "chunk_count": 24,
        }

    from app.ml.recommender import build_product_context

    context = await build_product_context(
        product_id=product_id,
        store_id=store_id,
        query=query,
    )
    has_kb = bool(context.get("raw_chunks"))
    context["has_knowledge_base"] = has_kb
    context["chunk_count"] = len(context.get("raw_chunks") or [])
    return context
