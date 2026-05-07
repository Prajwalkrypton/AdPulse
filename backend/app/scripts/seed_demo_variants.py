"""
Pre-cache demo ad variants in Supabase for demo fallback.

Run from the backend/ directory:
    python -m app.scripts.seed_demo_variants

Purpose:
- Generates 5 realistic ad variants using Gemini (or falls back to hardcoded)
- Stores them in Supabase campaign_variants table under a demo campaign
- These serve as fallback if Gemini hits rate limits during the demo on Thursday
"""

import asyncio
import os
import sys

# Ensure the backend package is importable
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

from app.config import settings
from app.db.supabase_client import supabase

# ── Demo identifiers ────────────────────────────────────────────────────────
DEMO_STORE_ID = "00000000-0000-0000-0000-000000000000"
DEMO_CAMPAIGN_ID = "00000000-0000-0000-0000-000000000001"
# Must match the frontend dummy UUID used by Ad Studio when no products are loaded.
DEMO_PRODUCT_ID = "00000000-0000-0000-0000-000000000001"

# ── 5 hardcoded fallback variants ───────────────────────────────────────────
FALLBACK_VARIANTS = [
    {
        "variant_label": "A",
        "headline": "Glow Brighter This Season",
        "ad_copy": "Unlock radiant skin with Aurora Glow Serum — 124 units left. Limited drop. Your glow awaits.",
        "cta_text": "Shop Now",
        "predicted_ctr": 4.2,
        "platform": "instagram",
    },
    {
        "variant_label": "B",
        "headline": "Your Skin Deserves Aurora",
        "ad_copy": "Science-backed. Dermatologist loved. Aurora Glow Serum delivers visible results in 7 days.",
        "cta_text": "Try It Today",
        "predicted_ctr": 3.8,
        "platform": "facebook",
    },
    {
        "variant_label": "C",
        "headline": "Limited Stock — Act Fast",
        "ad_copy": "Only 124 bottles remaining. Aurora Glow Serum is selling out fast. Don't miss your glow-up.",
        "cta_text": "Grab Yours",
        "predicted_ctr": 5.1,
        "platform": "instagram",
    },
    {
        "variant_label": "D",
        "headline": "Transform Your Routine",
        "ad_copy": "Add Aurora Glow Serum to your morning ritual. Hydrating. Brightening. Effortless.",
        "cta_text": "Learn More",
        "predicted_ctr": 3.5,
        "platform": "facebook",
    },
    {
        "variant_label": "E",
        "headline": "Aurora — The Internet's Fave Serum",
        "ad_copy": "Join 10,000+ glowing customers. Aurora Glow Serum is the skincare secret everyone's talking about.",
        "cta_text": "Join the Glow",
        "predicted_ctr": 4.7,
        "platform": "x",
    },
]


async def try_gemini_variants() -> list[dict]:
    """Attempt to generate real variants using Gemini. Returns empty list on failure."""
    try:
        from app.services.gemini_service import GeminiService

        gemini = GeminiService()
        demo_product = {
            "id": DEMO_PRODUCT_ID,
            "title": "Aurora Glow Serum",
            "description": "A lightweight, fast-absorbing brightening serum with Vitamin C and Hyaluronic Acid.",
            "price": 1299,
            "category": "Skincare",
        }
        variants = await gemini.generate_ad_copy(
            product=demo_product,
            brand_voice="Warm, witty, slightly poetic. Avoid jargon.",
            platforms=["instagram", "facebook", "x"],
            tone="playful",
            num_variants=5,
        )
        result = []
        for v in variants:
            result.append(
                {
                    "variant_label": v.variant_label,
                    "headline": v.headline,
                    "ad_copy": v.ad_copy,
                    "cta_text": v.cta_text,
                    "predicted_ctr": v.predicted_ctr or 3.5,
                }
            )
        print(f"  ✅ Gemini generated {len(result)} variants")
        return result
    except Exception as e:
        print(f"  ⚠️  Gemini generation failed ({e}) — using hardcoded fallbacks")
        return []


def ensure_demo_campaign() -> None:
    """Create demo campaign if it doesn't exist."""
    if supabase is None:
        raise RuntimeError(
            "Supabase not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env"
        )

    # Ensure store exists first (campaigns.store_id has FK)
    ensure_demo_store()

    existing = (
        supabase.table("campaigns").select("id").eq("id", DEMO_CAMPAIGN_ID).execute()
    )
    if existing.data:
        print("  ✅ Demo campaign already exists")
        return

    supabase.table("campaigns").insert(
        {
            "id": DEMO_CAMPAIGN_ID,
            "store_id": DEMO_STORE_ID,
            "name": "Demo Campaign — Aurora Glow Serum",
            "objective": "conversion",
            "status": "draft",
            "platforms": ["instagram", "facebook", "x"],
            "budget": 50000.0,
            "spent": 0.0,
        }
    ).execute()
    print("  ✅ Demo campaign created")


def ensure_demo_store() -> None:
    """Create demo store row if it doesn't exist."""
    if supabase is None:
        return

    existing = supabase.table("stores").select("id").eq("id", DEMO_STORE_ID).execute()
    if existing.data:
        return

    supabase.table("stores").insert(
        {
            "id": DEMO_STORE_ID,
            "name": "Demo Store",
            "industry": "D2C",
            "description": "Seeded demo store for local development",
            "brand_voice": "Warm, witty, slightly poetic. Avoid jargon.",
            "timezone": "Asia/Kolkata",
            "currency": "INR",
        }
    ).execute()
    print("  ✅ Demo store created")


def ensure_demo_product() -> None:
    """Create demo product row if it doesn't exist."""
    if supabase is None:
        return

    ensure_demo_store()
    existing = (
        supabase.table("products").select("id").eq("id", DEMO_PRODUCT_ID).execute()
    )
    if existing.data:
        return

    supabase.table("products").insert(
        {
            "id": DEMO_PRODUCT_ID,
            "store_id": DEMO_STORE_ID,
            "sku": "AGS-001",
            "title": "Aurora Glow Serum",
            "description": "A lightweight, fast-absorbing brightening serum with Vitamin C and Hyaluronic Acid.",
            "category": "Skincare",
            "price": 1299,
            "inventory_count": 124,
            "image_urls": [],
            "tags": ["skincare", "serum", "vitamin-c"],
            "is_active": True,
        }
    ).execute()
    print("  ✅ Demo product created")


def clear_existing_variants() -> None:
    """Remove any previously seeded demo variants."""
    if supabase is None:
        return
    supabase.table("campaign_variants").delete().eq(
        "campaign_id", DEMO_CAMPAIGN_ID
    ).execute()
    print("  🗑️  Cleared existing demo variants")


def insert_variants(variants: list[dict]) -> None:
    """Insert variant rows into campaign_variants."""
    if supabase is None:
        return

    rows = []
    for v in variants:
        rows.append(
            {
                "campaign_id": DEMO_CAMPAIGN_ID,
                "variant_label": v["variant_label"],
                "headline": v.get("headline", ""),
                "ad_copy": v["ad_copy"],
                "cta_text": v.get("cta_text", "Learn More"),
                "predicted_ctr": v.get("predicted_ctr"),
                "image_url": None,  # images seeded separately if needed
                "impressions": 0,
                "clicks": 0,
                "conversions": 0,
                "is_winner": False,
            }
        )

    supabase.table("campaign_variants").insert(rows).execute()
    print(f"  ✅ Inserted {len(rows)} variants into campaign_variants")


async def main() -> None:
    print("\n🌱  AdPulse — Demo Variant Seeder")
    print("=" * 40)

    if supabase is None:
        print("❌  Supabase not configured. Add credentials to backend/.env")
        sys.exit(1)

    print("\n1. Ensuring demo campaign exists...")
    print("   (also ensuring demo store + product exist)")
    ensure_demo_product()
    ensure_demo_campaign()

    print("\n2. Clearing stale demo variants...")
    clear_existing_variants()

    print("\n3. Generating variants...")
    if settings.use_mock_data:
        print("  ℹ️  USE_MOCK_DATA=true — skipping Gemini, using hardcoded variants")
        variants = FALLBACK_VARIANTS
    else:
        variants = await try_gemini_variants()
        if not variants:
            variants = FALLBACK_VARIANTS

    print("\n4. Inserting variants...")
    insert_variants(variants)

    print("\n✅  Done! Demo variants are ready.")
    print(f"   Campaign ID : {DEMO_CAMPAIGN_ID}")
    print(f"   Variants    : {len(variants)}")
    print("   Fallback    : GET /api/v1/ads/variants/{campaign_id}\n")


if __name__ == "__main__":
    asyncio.run(main())
