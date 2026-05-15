"""
Market Template Router

POST /api/v1/templates/generate  — generate 3-5 ad templates for a market + brief
GET  /api/v1/templates/{market_id} — list cached/stored templates for a market
GET  /api/v1/templates/item/{template_id} — get a single template by DB id

All queries are scoped by market_id — no cross-market data leakage.
"""

from __future__ import annotations

import hashlib
import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.config import settings
from app.db.redis_client import redis_client
from app.db.supabase_client import supabase
from app.services.clerk_auth import get_current_user

router = APIRouter(prefix="/templates", tags=["Market Templates"])


class GenerateTemplatesRequest(BaseModel):
    market_id: str
    brief: str
    num_variants: int = 5


def _brief_hash(brief: str) -> str:
    return hashlib.sha256(brief.encode()).hexdigest()[:16]


@router.post("/generate")
async def generate_templates(
    payload: GenerateTemplatesRequest,
    _user: str = Depends(get_current_user),
):
    """
    Generate 3-5 ad templates grounded in the market's knowledge base.
    Returns cached result immediately if the brief was already processed.
    """
    if settings.use_mock_data:
        from app.services.template_service import _mock_templates
        templates = _mock_templates(payload.market_id, payload.brief)
        # Persist to Redis so list endpoint can retrieve them
        brief_hash = _brief_hash(payload.brief)
        cache_key = f"templates:{payload.market_id}:{brief_hash}"
        latest_key = f"templates_latest:{payload.market_id}"
        try:
            await redis_client.set(cache_key, json.dumps(templates), ttl=3600)
            existing_raw = await redis_client.get(latest_key)
            existing: list = json.loads(existing_raw) if existing_raw else []
            ids_seen = {t["id"] for t in templates}
            merged = templates + [t for t in existing if t.get("id") not in ids_seen]
            await redis_client.set(latest_key, json.dumps(merged[:50]), ttl=86400)
        except Exception:
            pass
        return {
            "market_id": payload.market_id,
            "templates": templates,
            "from_cache": False,
            "chunk_count": 0,
        }

    from app.services.template_service import generate_market_templates

    templates = await generate_market_templates(
        market_id=payload.market_id,
        brief=payload.brief,
        supabase=supabase,
        redis_client=redis_client,
        api_key=settings.gemini_api_key,
    )

    return {
        "market_id": payload.market_id,
        "templates": templates,
        "from_cache": False,
        "chunk_count": len(templates),
    }


@router.get("/{market_id}")
async def list_templates(
    market_id: str,
    limit: int = Query(default=20, le=100),
    _user: str = Depends(get_current_user),
):
    """List recent templates — reads Redis first, then Supabase, then static mock."""
    # 1. Redis (populated by generate endpoint, works in all modes)
    try:
        latest_key = f"templates_latest:{market_id}"
        cached = await redis_client.get(latest_key)
        if cached:
            templates = json.loads(cached)
            return {"market_id": market_id, "templates": templates[:limit], "total": len(templates), "from_cache": True}
    except Exception:
        pass

    # 2. Supabase (real mode only)
    if not settings.use_mock_data and supabase is not None:
        try:
            result = (
                supabase.table("templates")
                .select("id, market_id, brief_text, variants, chunk_count, created_at")
                .eq("market_id", market_id)
                .order("created_at", desc=True)
                .limit(limit)
                .execute()
            )
            rows = result.data or []
            all_variants: list = []
            for row in rows:
                variants = row.get("variants") or []  # type: ignore[union-attr]
                if isinstance(variants, str):
                    try:
                        variants = json.loads(variants)
                    except Exception:
                        variants = []
                for v in variants:
                    v["source_brief"] = row.get("brief_text", "")  # type: ignore[union-attr]
                    v["source_template_id"] = row.get("id")  # type: ignore[union-attr]
                all_variants.extend(variants)
            return {"market_id": market_id, "templates": all_variants, "total": len(all_variants)}
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Failed to list templates: {exc}")

    # 3. Static mock fallback
    from app.services.template_service import _mock_templates
    fallback = _mock_templates(market_id, "example brief")
    return {"market_id": market_id, "templates": fallback, "total": len(fallback)}


@router.get("/item/{template_id}")
async def get_template(
    template_id: str,
    _user: str = Depends(get_current_user),
):
    """Fetch a single template record by ID."""
    if settings.use_mock_data or supabase is None:
        raise HTTPException(status_code=404, detail="Template not found (mock mode)")

    result = (
        supabase.table("templates")
        .select("*")
        .eq("id", template_id)
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Template not found")
    return result.data


@router.get("/context/{market_id}")
async def get_market_context_manifest(
    market_id: str,
    _user: str = Depends(get_current_user),
):
    """
    Return a context manifest for a market (for CacheAwareContextLoader).
    Returns {source_count, total_chunks, sources[]} — never raw chunk text.
    """
    if settings.use_mock_data:
        return {
            "market_id": market_id,
            "source_count": 2,
            "total_chunks": 36,
            "sources": [
                {"source_id": "doc-001", "type": "brand_guide", "chunk_count": 24,
                 "summary": "aurora_brand_guide.pdf", "status": "complete"},
                {"source_id": "doc-002", "type": "product_sheet", "chunk_count": 12,
                 "summary": "aurora_serum_product_sheet.pdf", "status": "complete"},
            ],
        }

    from app.services.context_loader import build_session_context_manifest
    manifest = await build_session_context_manifest(
        market_id=market_id,
        redis_client=redis_client,
        supabase=supabase,
    )
    return manifest
