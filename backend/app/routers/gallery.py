"""
Gallery Router

GET  /api/v1/gallery              — list gallery items (market-scoped)
POST /api/v1/gallery/generate     — AI image generation from KB context
POST /api/v1/gallery/save-canvas  — save canvas PNG (base64) to gallery
DELETE /api/v1/gallery/{item_id}  — remove a gallery item
"""

from __future__ import annotations

import asyncio
import base64
import logging
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.config import settings
from app.db.supabase_client import get_supabase
from app.services.clerk_auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/gallery", tags=["Gallery"])

DEMO_MARKET_ID = "00000000-0000-0000-0000-000000000000"

MOCK_GALLERY_ITEMS = [
    {
        "id": "g-mock-001",
        "market_id": DEMO_MARKET_ID,
        "image_url": "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=800&q=80",
        "headline": "Reveal Your Radiance in 7 Days",
        "label": "summer-launch",
        "tags": ["beauty", "serum", "glow"],
        "source": "mock",
        "image_prompt": "Premium serum bottle on marble surface, golden hour lighting, soft bokeh",
        "created_at": "2026-05-10T08:00:00Z",
    },
    {
        "id": "g-mock-002",
        "market_id": DEMO_MARKET_ID,
        "image_url": "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=800&q=80",
        "headline": "Clean Beauty. Real Results.",
        "label": "brand-awareness",
        "tags": ["clean", "natural", "skincare"],
        "source": "mock",
        "image_prompt": "Woman applying serum, natural light, botanical elements, soft focus",
        "created_at": "2026-05-11T10:30:00Z",
    },
    {
        "id": "g-mock-003",
        "market_id": DEMO_MARKET_ID,
        "image_url": "https://images.unsplash.com/photo-1631390573174-e79e9a77c9ec?w=800&q=80",
        "headline": "7-Day Visible Glow Guarantee",
        "label": "product-launch",
        "tags": ["guarantee", "glow", "results"],
        "source": "mock",
        "image_prompt": "Glowing skin close-up, product bottle center, dreamy pastel tones",
        "created_at": "2026-05-12T14:00:00Z",
    },
]


# ─── Request models ───────────────────────────────────────────────────────────

class GalleryGenerateRequest(BaseModel):
    market_id: str = DEMO_MARKET_ID
    brief: str
    headline: Optional[str] = None
    template_id: Optional[str] = None
    label: Optional[str] = None
    tags: list[str] = []


class CanvasSaveRequest(BaseModel):
    market_id: str = DEMO_MARKET_ID
    base64_image: str          # data:image/png;base64,<data>
    headline: Optional[str] = None
    label: Optional[str] = "canvas"
    tags: list[str] = []


# ─── Endpoints ────────────────────────────────────────────────────────────────

@router.get("")
async def list_gallery(
    market_id: str = DEMO_MARKET_ID,
    limit: int = 30,
    _user=Depends(get_current_user),
):
    if settings.use_mock_data:
        return {"items": MOCK_GALLERY_ITEMS, "total": len(MOCK_GALLERY_ITEMS)}

    supabase = get_supabase()
    if supabase is None:
        return {"items": MOCK_GALLERY_ITEMS, "total": len(MOCK_GALLERY_ITEMS)}

    try:
        result = (
            supabase.table("gallery_items")
            .select("*")
            .eq("market_id", market_id)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        items = result.data or []
        if not items:
            return {"items": MOCK_GALLERY_ITEMS, "total": len(MOCK_GALLERY_ITEMS)}
        return {"items": items, "total": len(items)}
    except Exception:
        logger.exception("Failed to list gallery items")
        return {"items": MOCK_GALLERY_ITEMS, "total": len(MOCK_GALLERY_ITEMS)}


@router.post("/generate")
async def generate_gallery_image(
    req: GalleryGenerateRequest,
    _user=Depends(get_current_user),
):
    """
    Generate an AI image from KB context + brief using Gemini Imagen.
    Falls back to Pillow placeholder when Imagen is not available.
    """
    from app.services.gemini_service import (
        generate_image_bytes,
        generate_image_prompt_from_context,
        upload_to_supabase,
    )

    item_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()

    # Build image prompt — use KB chunks when in real mode
    if settings.use_mock_data:
        image_prompt = (
            f"Professional advertising photograph: {req.brief}. "
            f"Headline concept: '{req.headline or 'Premium Quality'}'. "
            "Clean studio lighting, premium aesthetic, high contrast, "
            "social media ready, 1:1 square format, photorealistic."
        )
    else:
        supabase = get_supabase()
        chunks: list[str] = []
        if supabase is not None:
            try:
                from app.services.context_loader import retrieve_relevant_chunks
                chunk_objs = await asyncio.to_thread(
                    retrieve_relevant_chunks,
                    req.brief,
                    req.market_id,
                    5,
                    supabase,
                    settings.gemini_api_key,
                )
                chunks = [c.get("content", "") for c in chunk_objs if c.get("content")]
            except Exception:
                logger.exception("KB chunk retrieval failed for gallery gen")

        context = {
            "brand_voice": "",
            "key_features": [],
            "target_audience": "",
            "suggested_tone": "premium",
            "raw_chunks": chunks,
        }
        image_prompt = await asyncio.to_thread(
            generate_image_prompt_from_context,
            req.headline or req.brief[:60],
            context,
        )

    # Generate image bytes (returns list of tuples)
    results = await asyncio.to_thread(generate_image_bytes, image_prompt)
    image_bytes_raw, _content_type, gen_source = results[0] if results else (b"", "image/png", "failed")

    # Upload to Supabase Storage (primary) and MinIO (secondary)
    url, _status = await asyncio.to_thread(upload_to_supabase, image_bytes_raw)
    image_url = url or "https://placehold.co/1080x1080/0B0F14/10b981?text=AdPulse+Creative"

    minio_path: Optional[str] = None
    if image_bytes_raw:
        try:
            from app.services.minio_service import upload_file as _minio_upload
            minio_path = _minio_upload(
                data=image_bytes_raw,
                object_path=f"gallery/{item_id}.png",
                content_type="image/png",
            )
        except Exception:
            pass

    item = {
        "id": item_id,
        "market_id": req.market_id,
        "session_id": None,
        "image_url": image_url,
        "minio_path": minio_path,
        "headline": req.headline or req.brief[:80],
        "template_id": req.template_id,
        "label": req.label or "ai-generated",
        "tags": req.tags,
        "source": gen_source,
        "image_prompt": image_prompt,
        "created_at": now,
    }

    # Always save to Supabase if available (regardless of mock mode)
    supabase_client = get_supabase()
    if supabase_client is not None:
        try:
            supabase_client.table("gallery_items").insert(item).execute()
        except Exception:
            logger.exception("Failed to persist gallery_item to Supabase")

    return {"item": item, "source": gen_source}


@router.post("/save-canvas")
async def save_canvas_image(
    req: CanvasSaveRequest,
    _user=Depends(get_current_user),
):
    """Upload a canvas PNG (base64) to Supabase and save as gallery_item."""
    from app.services.gemini_service import upload_to_supabase

    # Decode base64 — strip data URI prefix if present
    raw_b64 = req.base64_image.split(",")[-1]
    try:
        image_bytes = base64.b64decode(raw_b64)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 image")

    item_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()

    url, _status = await asyncio.to_thread(upload_to_supabase, image_bytes)
    image_url = url or "https://placehold.co/1080x1080/0B0F14/10b981?text=Canvas+Save"

    minio_path: Optional[str] = None
    try:
        from app.services.minio_service import upload_file as _minio_upload
        minio_path = _minio_upload(data=image_bytes, object_path=f"gallery/canvas/{item_id}.png", content_type="image/png")
    except Exception:
        pass

    item = {
        "id": item_id,
        "market_id": req.market_id,
        "session_id": None,
        "image_url": image_url,
        "minio_path": minio_path,
        "headline": req.headline or "Canvas Creation",
        "template_id": None,
        "label": req.label or "canvas",
        "tags": req.tags,
        "source": "canvas",
        "image_prompt": None,
        "created_at": now,
    }

    supabase_client = get_supabase()
    if supabase_client is not None:
        try:
            supabase_client.table("gallery_items").insert(item).execute()
        except Exception:
            logger.exception("Failed to persist canvas gallery_item to Supabase")

    return {"item": item}


class CanvasSuggestRequest(BaseModel):
    headline: str = ""
    brief: str = ""
    dominant_color: str = ""


@router.post("/canvas-suggest")
async def canvas_suggest(req: CanvasSuggestRequest, _user=Depends(get_current_user)):
    """AI color, highlight, and copy recommendations for canvas editing."""
    from app.services.gemini_service import generate_text
    prompt = (
        f"You are a visual ad design expert.\n"
        f"Headline: {req.headline}\nBrief: {req.brief}\nDominant colour: {req.dominant_color or 'unknown'}\n\n"
        "Return ONLY valid JSON (no markdown):\n"
        '{"palette":["#hex1","#hex2","#hex3"],'
        '"highlight_color":"#hex",'
        '"text_colors":["#hex1","#hex2"],'
        '"overlay_opacity":0.45,'
        '"font_suggestion":"Sans-serif or Serif",'
        '"cta_text":"short CTA",'
        '"layout_tip":"one sentence"}'
    )
    try:
        from google import genai as _genai
        client = _genai.Client(api_key=settings.gemini_api_key)
        resp = client.models.generate_content(model=settings.gemini_model or "gemini-2.5-flash", contents=prompt)
        import re as _re, json as _json
        m = _re.search(r"\{.*\}", resp.text, _re.DOTALL)
        if m:
            return _json.loads(m.group(0))
    except Exception as exc:
        logger.warning("Canvas suggest failed: %s", exc)
    return {
        "palette": ["#10b981", "#6366f1", "#fbbf24"],
        "highlight_color": "#10b981",
        "text_colors": ["#ffffff", "#000000"],
        "overlay_opacity": 0.45,
        "font_suggestion": "Sans-serif",
        "cta_text": "Shop Now",
        "layout_tip": "Place headline in top third, CTA bottom centre.",
    }


@router.delete("/{item_id}")
async def delete_gallery_item(
    item_id: str,
    _user=Depends(get_current_user),
):
    if settings.use_mock_data:
        return {"deleted": True}

    supabase = get_supabase()
    if supabase is None:
        return {"deleted": True}

    try:
        supabase.table("gallery_items").delete().eq("id", item_id).execute()
        return {"deleted": True}
    except Exception:
        logger.exception("Failed to delete gallery item")
        raise HTTPException(status_code=500, detail="Delete failed")
