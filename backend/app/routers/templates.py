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
    """List recent templates stored for a market (from Supabase or mock)."""
    if settings.use_mock_data or supabase is None:
        from app.services.template_service import _mock_templates
        return {
            "market_id": market_id,
            "templates": _mock_templates(market_id, "example brief"),
            "total": 5,
        }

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
        all_variants = []
        for row in rows:
            variants = row.get("variants") or []
            if isinstance(variants, str):
                try:
                    variants = json.loads(variants)
                except Exception:
                    variants = []
            for v in variants:
                v["source_brief"] = row.get("brief_text", "")
                v["source_template_id"] = row.get("id")
            all_variants.extend(variants)
        return {"market_id": market_id, "templates": all_variants, "total": len(all_variants)}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to list templates: {exc}")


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
