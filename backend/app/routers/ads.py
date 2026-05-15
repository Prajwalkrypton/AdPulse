"""Ad generation endpoints — Gemini-powered copy, image, and voiceover."""

import logging
import uuid as _uuid
from datetime import datetime, timezone
from typing import Optional
from uuid import UUID
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from app.config import settings
from app.db.supabase_client import supabase
from app.ml.ctr_model import predict_ctr
from app.models.ads import (
    AdGenerateMvpResponse,
    AdGenerateRequest,
    AdGenerateResponse,
    AdPreviewRequest,
    AdVariant,
    VoiceoverRequest,
    VoiceoverResponse,
    AdPreviewRequest,
    AdPreviewResponse,
    SocialPublishRequest,
)
from app.services.clerk_auth import get_current_user
from app.utils.user_identity import resolve_internal_user_id

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ads", tags=["Ad Studio"])


_DEMO_STORE_ID = "00000000-0000-0000-0000-000000000000"
_DEMO_PRODUCT_ID = "00000000-0000-0000-0000-000000000001"
_DEMO_CAMPAIGN_ID = "00000000-0000-0000-0000-000000000001"


def _fallback_variants(num_variants: int = 3) -> list[AdVariant]:
    labels = ["A", "B", "C", "D", "E"]
    seed = [
        {
            "headline": "Glow Brighter This Season",
            "ad_copy": "Aurora Glow Serum delivers radiant skin in days — limited stock. Your glow-up starts now.",
            "cta_text": "Shop Now",
            "predicted_ctr": 4.2,
        },
        {
            "headline": "Your Skin Deserves Aurora",
            "ad_copy": "Lightweight, fast-absorbing, and loved by skincare fans. Make Aurora your daily ritual.",
            "cta_text": "Try It Today",
            "predicted_ctr": 3.8,
        },
        {
            "headline": "Limited Stock — Act Fast",
            "ad_copy": "Selling out fast. Grab Aurora Glow Serum before it’s gone and glow all season long.",
            "cta_text": "Grab Yours",
            "predicted_ctr": 5.1,
        },
    ]
    out: list[AdVariant] = []
    for i, item in enumerate(seed[: max(1, min(num_variants, len(seed)))]):
        out.append(
            AdVariant(
                variant_label=labels[i],
                headline=item["headline"],
                ad_copy=item["ad_copy"],
                cta_text=item["cta_text"],
                predicted_ctr=item.get("predicted_ctr"),
            )
        )
    return out


def _demo_variants_from_db(limit: int = 3) -> list[AdVariant]:
    """Fetch pre-seeded demo variants from Supabase for the demo campaign."""
    if supabase is None:
        return []
    try:
        result = (
            supabase.table("campaign_variants")
            .select("variant_label, headline, ad_copy, cta_text, predicted_ctr, image_url")
            .eq("campaign_id", _DEMO_CAMPAIGN_ID)
            .order("variant_label")
            .limit(limit)
            .execute()
        )
        rows = result.data or []
        variants: list[AdVariant] = []
        for row in rows:
            variants.append(
                AdVariant(
                    variant_label=row.get("variant_label") or "A",
                    headline=row.get("headline") or "",
                    ad_copy=row.get("ad_copy") or "",
                    cta_text=row.get("cta_text") or "Learn More",
                    predicted_ctr=float(row.get("predicted_ctr") or 0) or None,
                )
            )
        return variants
    except Exception:
        return []


def _save_variants_to_gallery(variants: list, image_url: str | None, product_name: str) -> None:
    """Insert ad variants into gallery_items so the Gallery page shows them."""
    if supabase is None:
        return
    now = datetime.now(timezone.utc).isoformat()
    for variant in variants:
        try:
            supabase.table("gallery_items").insert({
                "id": str(_uuid.uuid4()),
                "market_id": _DEMO_STORE_ID,
                "image_url": getattr(variant, "image_url", None) or image_url,
                "headline": getattr(variant, "headline", None) or product_name,
                "label": f"ad-studio-{getattr(variant, 'variant_label', 'a').lower()}",
                "tags": ["ad-studio", "generated"],
                "source": "ad-studio",
                "image_prompt": None,
                "created_at": now,
            }).execute()
        except Exception as e:
            logger.warning("Failed to save variant to gallery_items: %s", e)


class ImageGenerateRequest(BaseModel):
    product_id: UUID
    style: str = "product_showcase"


async def _resolve_internal_user_id(clerk_id: str) -> Optional[str]:
    """Resolve internal UUID from Clerk ID if possible."""
    if settings.use_mock_data:
        return None
    try:
        user_res = supabase.table("users").select("id").eq("clerk_id", clerk_id).single().execute()
        if user_res.data:
            internal_id = user_res.data["id"]
            # Validate UUID
            try:
                UUID(str(internal_id))
                return internal_id
            except (ValueError, TypeError):
                return None
    except Exception as e:
        logger.warning(f"Could not resolve internal UUID for clerk_id {clerk_id}: {e}")
    return None


@router.post("/generate", response_model=AdGenerateResponse)
async def generate_ad(payload: AdGenerateRequest, _clerk_id: str = Depends(get_current_user)):
    """
    Main ad generation endpoint. 
    Returns multiple tonal variants with generated copy and images.
    """
    # 0. Resolve internal user UUID from Clerk ID
    db_user_id = await _resolve_internal_user_id(_clerk_id)

    if settings.use_mock_data:
        mock_ctrs = {"A": 3.6, "B": 4.2, "C": 5.1}
        variants = [
            AdVariant(
                variant_label=label,
                headline="Glow brighter with Aurora",
                ad_copy="A clean, conversion-ready ad variant for your next launch.",
                cta_text="Shop Now",
                predicted_ctr=mock_ctrs[label],
            )
            for label in ["A", "B", "C"]
        ]
        # Persist mock-generated ads to gallery_items so gallery page shows them
        _save_variants_to_gallery(variants, image_url=None, product_name="Aurora (Demo)")
        return AdGenerateResponse(
            product_id=payload.product_id, variants=variants, image_url=None
        )

    assert supabase is not None
    # Fetch product details
    try:
        product_result = (
            supabase.table("products")
            .select("*")
            .eq("id", str(payload.product_id))
            .single()
            .execute()
        )
    except Exception as exc:
        # Supabase PostgREST returns PGRST116 when .single() yields 0 rows
        msg = str(exc)
        if "PGRST116" in msg and "0 rows" in msg:
            raise HTTPException(status_code=404, detail="Product not found")
        raise
    if not getattr(product_result, "data", None):
        raise HTTPException(status_code=404, detail="Product not found")

    product = product_result.data

    from app.services.gemini_service import GeminiService

    gemini = GeminiService()
    pipeline = await gemini.generate_full_ad(
        product_name=product.get("title") or "",
        description=product.get("description", "") or "",
    )

    data = (pipeline or {}).get("data") or {}
    meta = (pipeline or {}).get("meta") or {}

    copy = data.get("ad_copy") or {}
    sentiment = data.get("sentiment")
    image_url = data.get("image_url")
    status = data.get("status")
    source = meta.get("source")

    variants_data = data.get("variants") or []
    variants = []
    for i, v in enumerate(variants_data):
        variants.append(
            AdVariant(
                variant_label=chr(ord("A") + i),
                headline=str(v.get("headline") or ""),
                ad_copy=str(v.get("body") or ""),
                cta_text=str(v.get("cta") or "Learn More"),
                image_url=v.get("image_url") or image_url,
                voiceover_url=v.get("voiceover_url"),
            )
        )
    
    # If no variants in data, fallback to the single one
    if not variants:
        variants = [
            AdVariant(
                variant_label="A",
                headline=str(copy.get("headline") or ""),
                ad_copy=str(copy.get("body") or ""),
                cta_text=str(copy.get("cta") or "Learn More"),
                image_url=image_url,
            )
        ]

    # Predict CTR for each variant
    for variant in variants:
        try:
            score = await predict_ctr(
                product=product,
                campaign={"objective": "conversion"},
                platform=payload.platforms[0] if payload.platforms else "instagram",
                tone=payload.tone,
            )
            variant.predicted_ctr = round(score * 100, 2)
        except Exception:
            pass  # CTR prediction is optional

    # Mirror variants into gallery_items (what the Gallery page reads)
    _save_variants_to_gallery(variants, image_url=image_url, product_name=product.get("title") or "Product")

    # Save all variants to generated_ads for the Gallery
    try:
        for variant in variants:
            payload_data = {
                "product_name": product.get("title") or "Unknown Product",
                "caption": variant.ad_copy,
                "image_url": variant.image_url or image_url,
                "voiceover_url": variant.voiceover_url,
            }
            if db_user_id:
                payload_data["user_id"] = db_user_id
                
            supabase.table("generated_ads").insert(payload_data).execute()
    except Exception as e:
        logger.warning(f"Failed to save variants to gallery: {e}")
        pass  # Non-fatal

    # Save variants to campaign_variants if a campaign_id was provided
    if payload.campaign_id is not None:
        try:
            for v in variants:
                supabase.table("campaign_variants").insert(
                    {
                        "campaign_id": str(payload.campaign_id),
                        "variant_label": v.variant_label,
                        "ad_copy": v.ad_copy,
                        "headline": v.headline,
                        "cta_text": v.cta_text,
                        "predicted_ctr": v.predicted_ctr,
                        "image_url": v.image_url,
                        "impressions": 0,
                        "clicks": 0,
                        "conversions": 0,
                        "is_winner": False,
                        "voiceover_url": v.voiceover_url,
                    }
                ).execute()
        except Exception:
            pass  # DB insert failure is non-fatal; response is still returned

    return AdGenerateResponse(
        product_id=payload.product_id,
        variants=variants,
        image_url=image_url,
        sentiment=sentiment,
        source=source,
        status=status,
    )


@router.post("/generate-mvp", response_model=AdGenerateMvpResponse)
async def generate_ad_mvp(payload: AdGenerateRequest, _clerk_id: str = Depends(get_current_user)):
    """Generate a full ad payload using the MVP wrapper response (success/data/meta)."""
    db_user_id = await _resolve_internal_user_id(_clerk_id)
    if settings.use_mock_data:
        raise HTTPException(status_code=400, detail="MVP pipeline requires USE_MOCK_DATA=false")

    assert supabase is not None
    try:
        product_result = (
            supabase.table("products")
            .select("*")
            .eq("id", str(payload.product_id))
            .single()
            .execute()
        )
    except Exception as exc:
        msg = str(exc)
        if "PGRST116" in msg and "0 rows" in msg:
            raise HTTPException(status_code=404, detail="Product not found")
        raise
    if not getattr(product_result, "data", None):
        raise HTTPException(status_code=404, detail="Product not found")

    product = product_result.data

    from app.services.gemini_service import GeminiService

    gemini = GeminiService()
    pipeline = await gemini.generate_full_ad(
        product_name=product.get("title") or "",
        description=product.get("description", "") or "",
    )

    # Ensure variants field is present with AdVariant objects as expected by the model
    data = pipeline.get("data") or {}
    copy = data.get("ad_copy") or {}
    image_url = data.get("image_url")
    variants_payload = data.get("variants") or []
    variants: list[AdVariant] = []
    for i, v in enumerate(variants_payload[: max(1, payload.num_variants)]):
        variants.append(
            AdVariant(
                variant_label=chr(ord("A") + i),
                headline=str(v.get("headline") or copy.get("headline") or ""),
                ad_copy=str(v.get("body") or copy.get("body") or ""),
                cta_text=str(v.get("cta") or copy.get("cta") or "Learn More"),
                image_url=image_url,
            )
        )

    data["variants"] = variants
    pipeline["data"] = data
    return AdGenerateMvpResponse(**pipeline)


@router.post("/generate-image")
async def generate_image(payload: ImageGenerateRequest, _user_id: str = Depends(get_current_user)):
    """Generate an ad image for a product using Gemini Imagen."""
    if settings.use_mock_data:
        return {"image_url": None, "product_id": str(payload.product_id)}

    assert supabase is not None
    try:
        product_result = (
            supabase.table("products")
            .select("*")
            .eq("id", str(payload.product_id))
            .single()
            .execute()
        )
    except Exception as exc:
        msg = str(exc)
        if "PGRST116" in msg and "0 rows" in msg:
            raise HTTPException(status_code=404, detail="Product not found")
        raise
    if not product_result.data:
        raise HTTPException(status_code=404, detail="Product not found")

    product = product_result.data

    from app.services.gemini_service import GeminiService

    gemini = GeminiService()
    try:
        url = await gemini.generate_ad_image(
            product_title=product["title"],
            description=product.get("description", ""),
            style=payload.style,
        )
    except Exception as exc:
        if settings.require_real_ai:
            raise HTTPException(
                status_code=502,
                detail=f"Image generation failed: {exc}",
            )
        url = None
    return {"image_url": url, "product_id": str(payload.product_id)}


@router.post("/generate-voiceover", response_model=VoiceoverResponse)
async def generate_voiceover(payload: VoiceoverRequest):
    """Generate a voiceover audio file from ad copy text."""
    from app.services.gemini_service import GeminiService

    gemini = GeminiService()
    audio_url = await gemini.generate_voiceover(
        script=payload.script,
        voice_config={"voice": payload.voice, "speaking_rate": payload.speaking_rate},
    )

    # Persist voiceover to gallery_items so it shows up in the Gallery
    if supabase is not None and audio_url:
        try:
            now = datetime.now(timezone.utc).isoformat()
            supabase.table("gallery_items").insert({
                "id": str(_uuid.uuid4()),
                "market_id": _DEMO_STORE_ID,
                "session_id": None,
                "image_url": None,
                "audio_url": audio_url,
                "minio_path": None,
                "headline": payload.script[:80],
                "label": "voiceover",
                "tags": ["ad-studio", "voiceover"],
                "source": "voiceover",
                "image_prompt": payload.script[:500],
                "created_at": now,
            }).execute()
        except Exception as e:
            logger.warning("Failed to save voiceover to gallery_items: %s", e)

    # Also save audio to MinIO if available
    if audio_url:
        try:
            import httpx as _httpx
            from app.services.minio_service import upload_file as _minio_upload
            async with _httpx.AsyncClient(timeout=15) as _hclient:
                _resp = await _hclient.get(audio_url)
                if _resp.status_code == 200:
                    _minio_upload(
                        data=_resp.content,
                        object_path=f"voiceovers/{str(_uuid.uuid4())}.mp3",
                        content_type="audio/mpeg",
                    )
        except Exception:
            pass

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
                {
                    "platform": platform,
                    "preview_data": {
                        "headline": "Mock preview",
                        "body": "Connect live data to preview saved variants.",
                        "cta": "Learn More",
                    },
                }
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
            previews.append(
                {
                    "platform": "instagram",
                    "preview_data": {
                        "caption": v["ad_copy"],
                        "image_url": v.get("image_url"),
                        "format": "square_1080x1080",
                    },
                }
            )
        elif platform == "facebook":
            previews.append(
                {
                    "platform": "facebook",
                    "preview_data": {
                        "headline": v.get("headline", ""),
                        "body": v["ad_copy"],
                        "cta": v.get("cta_text", "Learn More"),
                        "image_url": v.get("image_url"),
                    },
                }
            )
        elif platform == "twitter":
            tweet_text = f"{v.get('headline', '')} {v['ad_copy'][:200]}"
            previews.append(
                {
                    "platform": "twitter",
                    "preview_data": {
                        "tweet": tweet_text[:280],
                        "image_url": v.get("image_url"),
                    },
                }
            )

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
    """Publish an ad to social (Twitter). Mock mode returns a stub response."""
    if settings.use_mock_data:
        return {
            "success": True,
            "message": "Mock: ad posted to Twitter!",
            "tweet_id": "mock_tweet_123",
            "tweet_url": "https://x.com/mock/status/mock_tweet_123",
        }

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

    resolved_user_id = resolve_internal_user_id(str(ad["user_id"]))

    # 2. Fetch Social Account (Twitter)
    account_res = (
        supabase.table("social_accounts")
        .select("*")
        .eq("user_id", resolved_user_id)
        .eq("platform", "twitter")
        .single()
        .execute()
    )
    if not account_res.data:
        raise HTTPException(status_code=404, detail="No linked Twitter account found for this user")
    
    account = account_res.data

    # 3. ACTUAL PUBLISH
    from app.services.social.twitter import TwitterConnector
    connector = TwitterConnector()
    
    try:
        tweet_id = await connector.publish_post(
            account=account,
            content=ad["caption"],
            media_url=ad["image_url"]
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
