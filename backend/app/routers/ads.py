"""Ad generation endpoints — Gemini-powered copy, image, and voiceover."""
from fastapi import APIRouter, HTTPException
from uuid import UUID
from app.models.ads import (
    AdGenerateRequest,
    AdGenerateResponse,
    VoiceoverRequest,
    VoiceoverResponse,
    AdPreviewRequest,
    AdPreviewResponse,
    SocialPublishRequest,
)
from app.db.supabase_client import supabase
from app.config import settings

router = APIRouter(prefix="/ads", tags=["Ad Studio"])


@router.post("/generate", response_model=AdGenerateResponse)
async def generate_ad(payload: AdGenerateRequest):
    """
    Generate AI ad copy variants for a product using Gemini.
    Stores variants in campaign_variants table.
    """
    if settings.use_mock_data:
        variants = [
            {"variant_label": "A", "headline": "Glow brighter with Aurora", "ad_copy": "A clean, conversion-ready ad variant for your next launch.", "cta_text": "Shop Now", "platform": platform}
            for platform in payload.platforms
        ]
        return AdGenerateResponse(product_id=payload.product_id, variants=variants, image_url=None)

    assert supabase is not None
    # Fetch product details
    product_result = (
        supabase.table("products")
        .select("*")
        .eq("id", str(payload.product_id))
        .single()
        .execute()
    )
    if not product_result.data:
        raise HTTPException(status_code=404, detail="Product not found")

    product = product_result.data

    # Call Gemini service
    from app.services.gemini_service import GeminiService
    gemini = GeminiService()
    variants = await gemini.generate_ad_copy(
        product=product,
        brand_voice=payload.brand_voice or "",
        platforms=payload.platforms,
        tone=payload.tone,
        num_variants=payload.num_variants,
    )

    # Optionally generate image for the first variant
    image_url = None
    try:
        image_url = await gemini.generate_ad_image(
            product_title=product["title"],
            description=product.get("description", ""),
            style="product_showcase",
        )
    except Exception:
        pass  # Image generation is optional

    return AdGenerateResponse(
        product_id=payload.product_id,
        variants=variants,
        image_url=image_url,
    )


@router.post("/generate-voiceover", response_model=VoiceoverResponse)
async def generate_voiceover(payload: VoiceoverRequest):
    """Generate a voiceover audio file from ad copy text."""
    from app.services.gemini_service import GeminiService
    gemini = GeminiService()
    audio_url = await gemini.generate_voiceover(
        script=payload.script,
        voice_config={"voice": payload.voice, "speaking_rate": payload.speaking_rate},
    )
    return VoiceoverResponse(audio_url=audio_url)


@router.get("/variants/{campaign_id}")
async def get_ad_variants(campaign_id: UUID):
    """Get all generated variants for a campaign."""
    if settings.use_mock_data:
        return {"variants": []}

    assert supabase is not None
    result = (
        supabase.table("campaign_variants")
        .select("*")
        .eq("campaign_id", str(campaign_id))
        .order("variant_label")
        .execute()
    )
    return {"variants": result.data}


@router.post("/preview")
async def preview_ad(payload: AdPreviewRequest):
    """Return platform-specific preview data for a variant."""
    if settings.use_mock_data:
        return {
            "previews": [
                {"platform": platform, "preview_data": {"headline": "Mock preview", "body": "Connect live data to preview saved variants.", "cta": "Learn More"}}
                for platform in payload.platforms
            ]
        }

    assert supabase is not None
    variant = (
        supabase.table("campaign_variants")
        .select("*")
        .eq("id", str(payload.campaign_variant_id))
        .single()
        .execute()
    )
    if not variant.data:
        raise HTTPException(status_code=404, detail="Variant not found")

    v = variant.data
    previews = []
    for platform in payload.platforms:
        if platform == "instagram":
            previews.append({
                "platform": "instagram",
                "preview_data": {
                    "caption": v["ad_copy"],
                    "image_url": v.get("image_url"),
                    "format": "square_1080x1080",
                },
            })
        elif platform == "facebook":
            previews.append({
                "platform": "facebook",
                "preview_data": {
                    "headline": v.get("headline", ""),
                    "body": v["ad_copy"],
                    "cta": v.get("cta_text", "Learn More"),
                    "image_url": v.get("image_url"),
                },
            })
        elif platform == "twitter":
            tweet_text = f"{v.get('headline', '')} {v['ad_copy'][:200]}"
            previews.append({
                "platform": "twitter",
                "preview_data": {
                    "tweet": tweet_text[:280],
                    "image_url": v.get("image_url"),
                },
            })

    return {"previews": previews}


@router.get("/gallery")
async def get_ad_gallery():
    """Fetch all generated ads for the gallery."""
    if settings.use_mock_data:
        return {
            "items": [
                {
                    "id": "1",
                    "image_url": "https://images.unsplash.com/photo-1523275335684-37898b6baf30?q=80&w=1000",
                    "caption": "Elevate your daily routine with the all-new Aurora Minimalist Watch. Elegance meets precision. ✨",
                    "product_name": "Aurora Watch",
                    "created_at": "2024-05-01T10:00:00Z"
                },
                {
                    "id": "2",
                    "image_url": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=1000",
                    "caption": "Sound that moves you. Experience studio-quality audio anywhere with Aurora Wireless Headphones. 🎧",
                    "product_name": "Aurora Headphones",
                    "created_at": "2024-05-02T14:30:00Z"
                },
                {
                    "id": "3",
                    "image_url": "https://images.unsplash.com/photo-1572635196237-14b3f281503f?q=80&w=1000",
                    "caption": "The future of vision. Lightweight, stylish, and built for the modern explorer. Discover Aurora Sun-Gazers.",
                    "product_name": "Aurora Sunglasses",
                    "created_at": "2024-05-03T09:15:00Z"
                }
            ]
        }

    assert supabase is not None
    # Use the generated_ads table where your dummy ads are stored
    result = (
        supabase.table("generated_ads")
        .select("*")
        .order("created_at", desc=True)
        .execute()
    )
    return {"items": result.data}


@router.post("/publish")
async def publish_to_social(payload: SocialPublishRequest):
    """
    Dry-run for social publishing. 
    Fetches data and prints to console instead of posting.
    """
    from app.utils.encryption import decrypt_token

    # 1. Fetch Ad Details
    ad_res = (
        supabase.table("generated_ads")
        .select("*")
        .eq("id", payload.ad_id)
        .single()
        .execute()
    )
    if not ad_res.data:
        raise HTTPException(status_code=404, detail="Ad not found in generated_ads")
    
    ad = ad_res.data

    # 2. Fetch Social Account (Twitter)
    account_res = (
        supabase.table("social_accounts")
        .select("*")
        .eq("user_id", str(ad["user_id"]))
        .eq("platform", "twitter")
        .single()
        .execute()
    )
    if not account_res.data:
        raise HTTPException(status_code=404, detail="No linked Twitter account found for this user")
    
    account = account_res.data

    # 3. Decrypt Token
    token = decrypt_token(account["access_token_encrypted"])

    # 4. ACTUAL PUBLISH
    from app.services.social.twitter import TwitterConnector
    connector = TwitterConnector()
    
    try:
        tweet_id = await connector.publish_post(
            text=ad["caption"],
            image_url=ad["image_url"],
            access_token=token
        )
    except Exception as e:
        print(f"❌ Twitter Error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Twitter API Error: {str(e)}")

    return {
        "success": True, 
        "message": "Ad successfully posted to Twitter!",
        "ad_title": ad.get('product_name'),
        "platform_username": account['platform_username'],
        "tweet_id": tweet_id,
        "tweet_url": f"https://twitter.com/{account['platform_username']}/status/{tweet_id}"
    }
