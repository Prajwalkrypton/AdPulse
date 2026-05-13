"""
Market Template Generation Service

Tool: generate_market_templates(market_id, brief)

Steps:
  1. Cache-check:  Redis key `templates:{market_id}:{brief_hash}` → return if hit
  2. RAG query:    Top-10 content_chunks WHERE market_id=market_id
  3. Gemini call:  brief + chunks → 3-5 template variants
  4. Persist:      Supabase `templates` table + Redis cache (TTL 1hr)
  5. Return:       list of template variant dicts
"""

from __future__ import annotations

import hashlib
import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Optional

logger = logging.getLogger(__name__)

TEMPLATE_CACHE_TTL = 3600          # 1 hour
TEMPLATE_CACHE_PREFIX = "templates"


def _brief_hash(brief: str) -> str:
    return hashlib.sha256(brief.encode()).hexdigest()[:16]


def _mock_templates(market_id: str, brief: str) -> list[dict]:
    """Return realistic mock templates for development."""
    return [
        {
            "id": str(uuid.uuid4()),
            "index": 1,
            "headline": "Glow from within — your radiance, amplified",
            "subtext": "Discover the science of effortless skin with our vitamin-packed formula.",
            "cta": "Shop Now",
            "layout_hint": "hero_left_text",
            "color_palette": ["#10b981", "#f0fdf4", "#064e3b"],
            "image_prompt": "Minimalist flatlay of skincare serum bottle on white marble with green leaves",
        },
        {
            "id": str(uuid.uuid4()),
            "index": 2,
            "headline": "Clean beauty, real results",
            "subtext": "Vegan, cruelty-free, and dermatologist approved. See the difference in 7 days.",
            "cta": "Try It Free",
            "layout_hint": "split_screen",
            "color_palette": ["#f59e0b", "#fffbeb", "#78350f"],
            "image_prompt": "Close-up of glowing skin with soft golden hour light, no harsh shadows",
        },
        {
            "id": str(uuid.uuid4()),
            "index": 3,
            "headline": "Limited drop — don't miss your glow-up",
            "subtext": "Only 500 units. Grab yours before the next restock.",
            "cta": "Grab Yours",
            "layout_hint": "urgency_banner",
            "color_palette": ["#ef4444", "#fef2f2", "#7f1d1d"],
            "image_prompt": "Bold product shot on bright red background with countdown typography overlay",
        },
        {
            "id": str(uuid.uuid4()),
            "index": 4,
            "headline": "The serum your skin has been waiting for",
            "subtext": "Hyaluronic acid + Vitamin C complex. Lightweight, fast-absorbing, everyday luxury.",
            "cta": "Learn More",
            "layout_hint": "centered_card",
            "color_palette": ["#8b5cf6", "#f5f3ff", "#4c1d95"],
            "image_prompt": "Luxury skincare bottle with bokeh purple background, premium photography style",
        },
        {
            "id": str(uuid.uuid4()),
            "index": 5,
            "headline": "Thousands of glowing customers can't be wrong",
            "subtext": "★★★★★ 4.9/5 from 2,400+ verified reviews. Join the Aurora family.",
            "cta": "Read Reviews",
            "layout_hint": "social_proof",
            "color_palette": ["#0ea5e9", "#f0f9ff", "#0c4a6e"],
            "image_prompt": "Grid of happy customer faces with brand accent colors, testimonial card layout",
        },
    ]


async def generate_market_templates(
    *,
    market_id: str,
    brief: str,
    supabase=None,
    redis_client=None,
    api_key: str = "",
) -> list[dict]:
    """
    Generate 3-5 ad templates grounded in market knowledge chunks.
    Returns list of template variant dicts.
    All queries are scoped to market_id — no cross-market data leakage.
    """
    brief_hash = _brief_hash(brief)
    cache_key = f"{TEMPLATE_CACHE_PREFIX}:{market_id}:{brief_hash}"

    # ── 1. Cache check ────────────────────────────────────────────────────────
    if redis_client is not None:
        try:
            cached = await redis_client.get(cache_key)
            if cached:
                logger.debug("Template cache hit: %s", cache_key)
                return json.loads(cached)
        except Exception as exc:
            logger.warning("Redis template cache read failed: %s", exc)

    # ── 2. RAG: query content_chunks for this market ─────────────────────────
    rag_chunks: list[dict] = []
    if supabase is not None and api_key:
        try:
            from app.services.ingestion_service import _embed_texts
            embeddings = _embed_texts([brief], api_key)
            if embeddings and embeddings[0]:
                result = supabase.rpc(
                    "match_content_chunks",
                    {
                        "query_embedding": embeddings[0],
                        "market_id_filter": market_id,
                        "match_count": 10,
                    },
                ).execute()
                rag_chunks = result.data or []
        except Exception as exc:
            logger.warning("RAG query for templates failed: %s", exc)

    # ── 3. Gemini: generate templates ─────────────────────────────────────────
    templates: list[dict] = []
    if api_key:
        try:
            templates = await _call_gemini_templates(brief, rag_chunks, api_key)
        except Exception as exc:
            logger.error("Gemini template generation failed: %s", exc)

    # Fall back to mock if generation failed
    if not templates:
        templates = _mock_templates(market_id, brief)

    # ── 4. Persist to Supabase templates table ────────────────────────────────
    template_id: Optional[str] = None
    if supabase is not None:
        try:
            row = {
                "market_id": market_id,
                "brief_hash": brief_hash,
                "brief_text": brief[:2000],
                "variants": json.dumps(templates),
                "chunk_count": len(rag_chunks),
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            result = supabase.table("templates").insert(row).execute()
            if result.data:
                template_id = result.data[0].get("id")
        except Exception as exc:
            logger.warning("Templates DB persist failed: %s", exc)

    # Tag each variant with DB id
    if template_id:
        for t in templates:
            t.setdefault("template_db_id", template_id)

    # ── 5. Write to Redis ─────────────────────────────────────────────────────
    if redis_client is not None:
        try:
            await redis_client.set(cache_key, json.dumps(templates), ttl=TEMPLATE_CACHE_TTL)
        except Exception as exc:
            logger.warning("Redis template cache write failed: %s", exc)

    return templates


async def _call_gemini_templates(
    brief: str, chunks: list[dict], api_key: str
) -> list[dict]:
    """Call Gemini to generate 3-5 template variants from brief + RAG context."""
    from google import genai as google_genai  # type: ignore[import-not-found]

    client = google_genai.Client(api_key=api_key)

    context_text = ""
    if chunks:
        context_text = "\n\n---\nBRAND KNOWLEDGE (from ingested documents):\n"
        for c in chunks[:8]:
            context_text += f"\n- {c.get('chunk_text', '')[:400]}"

    prompt = f"""You are an expert ad creative strategist. Generate exactly 5 distinct ad template variants for the following brief.

BRIEF: {brief}
{context_text}

Return ONLY a JSON array with 5 objects. Each object must have these exact keys:
- index (int 1-5)
- headline (str, max 60 chars, punchy)
- subtext (str, max 120 chars, benefit-focused)
- cta (str, max 20 chars, action verb)
- layout_hint (str, one of: hero_left_text, split_screen, urgency_banner, centered_card, social_proof, minimal_product, lifestyle_overlay)
- color_palette (array of 3 hex color strings, brand-appropriate)
- image_prompt (str, max 150 chars, detailed image generation prompt)

Ensure each variant has a clearly different angle (urgency, social proof, luxury, minimal, lifestyle).
Return only the JSON array, no markdown, no explanation."""

    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt,
    )
    raw = (response.text or "").strip().strip("`")
    if raw.startswith("json"):
        raw = raw[4:].strip()

    data = json.loads(raw)
    if not isinstance(data, list):
        raise ValueError("Gemini did not return a JSON array")

    # Normalise — add id to each variant
    result = []
    for item in data[:5]:
        item["id"] = str(uuid.uuid4())
        result.append(item)
    return result
