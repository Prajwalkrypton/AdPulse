"""
Market Template Generation Service (NLP-Enhanced)

Pipeline:
  1. Cache-check:  Redis key `templates:{market_id}:{brief_hash}` → return if hit
  2. NLP Analysis: Run NLPBriefAnalyzer → extract entities, keywords, tone, intent
  3. RAG query:    Use REFINED query (keywords-only) for vector search, not raw brief
  4. Gemini call:  brief + NLP analysis + RAG chunks → 5 tone-aware template variants
  5. Persist:      Supabase `templates` table + Redis cache (TTL 1hr)
  6. Return:       list of template variant dicts + NLP analysis metadata
"""

from __future__ import annotations

import hashlib
import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Optional

from app.models.brief_analysis import BriefAnalysis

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
    analysis: Optional[BriefAnalysis] = None,
) -> dict:
    """
    Generate 5 NLP-enhanced ad templates grounded in market knowledge chunks.

    Returns dict with:
      - templates: list of template variant dicts
      - nlp_analysis: the BriefAnalysis object (serialised)
      - chunk_count: number of RAG chunks used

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
                cached_data = json.loads(cached)
                # Return cached templates in the new dict format
                if isinstance(cached_data, list):
                    return {"templates": cached_data, "nlp_analysis": None, "chunk_count": 0}
                return cached_data
        except Exception as exc:
            logger.warning("Redis template cache read failed: %s", exc)

    # ── 2. NLP Analysis ──────────────────────────────────────────────────────
    if analysis is None:
        from app.services.nlp_brief_analyzer import brief_analyzer
        analysis = await brief_analyzer.analyze(brief)

    logger.info(
        "NLP Brief Analysis: tone=%s intent=%s industry=%s quality=%.2f keywords=%s",
        analysis.tone, analysis.intent, analysis.industry_vertical,
        analysis.brief_quality_score, analysis.keywords[:5],
    )

    # ── 3. RAG: query content_chunks using REFINED query ─────────────────────
    rag_chunks: list[dict] = []
    rag_query = analysis.refined_rag_query or brief
    if supabase is not None and api_key:
        try:
            from app.services.ingestion_service import _embed_texts
            embeddings = _embed_texts([rag_query], api_key)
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

    # ── 4. Gemini: generate NLP-enhanced templates ───────────────────────────
    templates: list[dict] = []
    if api_key:
        try:
            templates = await _call_gemini_templates_nlp(brief, rag_chunks, api_key, analysis)
        except Exception as exc:
            logger.error("Gemini NLP-enhanced template generation failed: %s", exc)

    # Fall back to mock if generation failed
    if not templates:
        templates = _mock_templates(market_id, brief)

    # ── 5. Persist to Supabase templates table ────────────────────────────────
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

    # ── 6. Write to Redis ─────────────────────────────────────────────────────
    cache_payload = {
        "templates": templates,
        "nlp_analysis": analysis.model_dump() if analysis else None,
        "chunk_count": len(rag_chunks),
    }
    if redis_client is not None:
        try:
            await redis_client.set(cache_key, json.dumps(cache_payload), ttl=TEMPLATE_CACHE_TTL)
        except Exception as exc:
            logger.warning("Redis template cache write failed: %s", exc)

    return cache_payload


async def _call_gemini_templates_nlp(
    brief: str, chunks: list[dict], api_key: str, analysis: BriefAnalysis
) -> list[dict]:
    """
    NLP-enhanced Gemini template generation.

    The prompt is enriched with:
    - Detected tone → guides the creative direction
    - Detected intent → guides layout selection
    - Extracted keywords → mandatory inclusions
    - Extracted entities → product/audience grounding
    - RAG chunks → brand knowledge context
    """
    from google import genai as google_genai
    from app.config import settings

    client = google_genai.Client(api_key=api_key)
    model = settings.gemini_model or "gemini-2.5-flash"

    # Build RAG context block
    context_text = ""
    if chunks:
        context_text = "\n\n---\nBRAND KNOWLEDGE (from ingested documents):\n"
        for c in chunks[:8]:
            context_text += f"\n- {c.get('chunk_text', '')[:400]}"

    # Build NLP intelligence block
    nlp_block = f"""
NLP ANALYSIS (extracted from brief preprocessing):
- Detected Tone: {analysis.tone}
- Campaign Intent: {analysis.intent}
- Industry: {analysis.industry_vertical}
- Key Keywords: {', '.join(analysis.keywords[:8])}
- Key Phrases: {', '.join(analysis.bigrams[:4])}
- Product Names: {', '.join(analysis.entities.product_names) or 'Not specified'}
- Target Audience: {', '.join(analysis.entities.audience_segments) or 'Not specified'}
- Campaign Goals: {', '.join(analysis.entities.goals) or 'General'}
- Value Propositions: {', '.join(analysis.entities.value_propositions) or 'Not specified'}
- Pain Points: {', '.join(analysis.entities.pain_points) or 'Not specified'}
- Suggested Layouts: {', '.join(analysis.suggested_layout_hints)}
- Brief Quality Score: {analysis.brief_quality_score}/1.0
"""

    prompt = f"""You are an expert ad creative strategist with deep NLP training.
Generate exactly 5 distinct ad template variants for the following brief.

IMPORTANT: Use the NLP analysis below to guide your creative decisions.
- Match the DETECTED TONE in your copy style
- Prioritize the SUGGESTED LAYOUTS in your layout_hint choices
- Incorporate the KEY KEYWORDS naturally into headlines and subtext
- Address the TARGET AUDIENCE directly
- Highlight the VALUE PROPOSITIONS
- Address the PAIN POINTS

BRIEF: {brief}
{nlp_block}
{context_text}

Return ONLY a JSON array with 5 objects. Each object must have these exact keys:
- index (int 1-5)
- headline (str, max 60 chars, punchy, must reflect the detected tone: {analysis.tone})
- subtext (str, max 120 chars, benefit-focused, must address the target audience)
- cta (str, max 20 chars, action verb matching the campaign intent: {analysis.intent})
- layout_hint (str, one of: hero_left_text, split_screen, urgency_banner, centered_card, social_proof, minimal_product, lifestyle_overlay)
- color_palette (array of 3 hex color strings, brand-appropriate for {analysis.industry_vertical} industry)
- image_prompt (str, max 150 chars, detailed image generation prompt)
- tone_tag (str, the tone used for this variant: {analysis.tone})
- target_audience (str, who this variant is aimed at)
- brief_similarity_score (float 0.0–1.0, how closely this template variant aligns with the original brief — consider keyword overlap, audience match, tone alignment, and intent coverage. Be honest: a template that closely mirrors the brief's product, audience, and goal should score 0.85+, while a more creative stretch should score 0.5–0.7)

Ensure each variant has a clearly different creative angle.
Return only the JSON array, no markdown, no explanation."""

    response = client.models.generate_content(model=model, contents=prompt)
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
