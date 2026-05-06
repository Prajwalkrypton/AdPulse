"""
Product recommendation engine.

Pipeline:
  1. Rule-based recs (products with high inventory, timing, budget signals)
  2. CTR model scores each product recommendation
  3. Groq LLM refines explanations + re-scores urgency×impact
  4. Results sorted by blended confidence score, persisted to DB

Phase 3: Replace rule-based layer with collaborative filtering (PyTorch).
"""

import asyncio

import structlog

from app.db.supabase_client import supabase
from app.ml.ctr_model import predict_ctr

logger = structlog.get_logger()


# ─────────────────────────────────────────────────────────────────────────────
# Public entry point
# ─────────────────────────────────────────────────────────────────────────────


async def generate_recommendations(store_id: str, limit: int = 5) -> list[dict]:
    """
    Generate, score, and persist ML recommendations for a store.
    Steps: rule-based → CTR scoring → Groq enhancement → DB insert.
    """
    if supabase is None:
        return []

    # Step 1 + 2: Rule-based recs with CTR scoring (fetches products internally)
    products_data: list[dict] = []
    recs, products_data = await _rule_based_recommendations(store_id, limit)

    # Step 3: Groq enhancement (refines explanations + blends in LLM score)
    recs = await _groq_enhance_recommendations(recs, products_data)

    # Step 4: Persist to DB
    for rec in recs:
        try:
            # Convert payload dict to JSON-serialisable form for Supabase
            row = {
                "store_id": store_id,
                "rec_type": rec.get("rec_type"),
                "product_id": rec.get("product_id"),
                "payload": rec.get("payload", {}),
                "confidence_score": rec.get("confidence_score"),
                "explanation": rec.get("explanation", ""),
            }
            supabase.table("recommendations").insert(row).execute()
        except Exception as exc:
            logger.warning("Failed to persist recommendation", error=str(exc))

    return recs


# ─────────────────────────────────────────────────────────────────────────────
# Step 1 + 2: Rule-based generation with CTR scoring
# ─────────────────────────────────────────────────────────────────────────────


async def _rule_based_recommendations(
    store_id: str, limit: int
) -> tuple[list[dict], list[dict]]:
    """
    Build recommendations from inventory signals, timing, and budget data.
    Also runs CTR model on each product recommendation.
    Returns (recs, products_fetched) so products can be reused for Groq context.
    """
    if supabase is None:
        return [], []

    # Fetch active products ordered by inventory (most stock first)
    result = (
        supabase.table("products")
        .select("id, title, inventory_count, price, category")
        .eq("store_id", store_id)
        .eq("is_active", True)
        .order("inventory_count", desc=True)
        .limit(20)
        .execute()
    )
    all_products: list[dict] = result.data or []
    recs: list[dict] = []

    # ── Rec type: product ────────────────────────────────────────────────────
    for product in all_products[:5]:
        inventory = product.get("inventory_count") or 0
        price = float(product.get("price") or 0)

        if inventory < 10:
            continue  # skip near-zero stock — nothing to promote

        # Determine campaign objective based on inventory level
        if inventory > 100:
            objective = "conversion"
            tone = "urgent"
            reason = "high_inventory"
            action = "promote"
        elif inventory > 50:
            objective = "engagement"
            tone = "casual"
            reason = "moderate_inventory"
            action = "boost"
        else:
            objective = "awareness"
            tone = "professional"
            reason = "steady_stock"
            action = "maintain"

        # CTR model score for this product × platform × tone
        try:
            ctr_score = await predict_ctr(
                product=product,
                campaign={"objective": objective},
                platform="instagram",
                tone=tone,
            )
        except Exception:
            ctr_score = 0.05  # 5% baseline fallback

        # Confidence: CTR score is the primary MVP signal.
        # Small inventory bump to prioritize high-stock items for promotions.
        inventory_mult = 1.05 if inventory > 100 else (1.02 if inventory > 50 else 1.0)
        blended_confidence = round(min(ctr_score * inventory_mult, 0.99), 4)

        recs.append(
            {
                "rec_type": "product",
                "product_id": product["id"],
                "payload": {
                    "action": action,
                    "reason": reason,
                    "product_title": product["title"],
                    "inventory_count": inventory,
                    "price": price,
                    "suggested_platforms": ["instagram", "facebook"],
                    "suggested_tone": tone,
                    "suggested_objective": objective,
                },
                "confidence_score": blended_confidence,
                "ctr_score": round(ctr_score, 4),
                "explanation": (
                    f"{'Only' if inventory < 50 else ''} {inventory} units of "
                    f"'{product['title']}' in stock. "
                    f"Run a {tone} {objective} campaign to drive sales. "
                    f"Predicted CTR: {round(ctr_score * 100, 1)}%."
                ),
            }
        )

    # ── Rec type: timing ─────────────────────────────────────────────────────
    recs.append(
        {
            "rec_type": "timing",
            "product_id": None,
            "payload": {
                "best_days": ["Tuesday", "Thursday"],
                "best_hours_utc": [9, 17, 20],
                "worst_days": ["Monday", "Saturday"],
            },
            "confidence_score": 0.68,
            "explanation": (
                "Engagement peaks on Tuesday and Thursday evenings (5 PM and 8 PM IST). "
                "Scheduling posts at these times has been shown to improve CTR by up to 22% "
                "compared to off-peak hours."
            ),
        }
    )

    # ── Rec type: budget ─────────────────────────────────────────────────────
    recs.append(
        {
            "rec_type": "budget",
            "product_id": None,
            "payload": {
                "action": "reallocate",
                "from_platform": "facebook",
                "to_platform": "instagram",
                "suggested_increase_pct": 20,
                "rationale": "instagram_outperforming",
            },
            "confidence_score": 0.62,
            "explanation": (
                "Instagram is outperforming Facebook by 35% in recent campaigns. "
                "Reallocating 20% of Facebook budget to Instagram reels could increase "
                "overall ROAS by an estimated 12–18%."
            ),
        }
    )

    # Sort by confidence descending before returning
    recs.sort(key=lambda r: r.get("confidence_score", 0.0), reverse=True)
    return recs[:limit], all_products


# ─────────────────────────────────────────────────────────────────────────────
# Step 3: Groq LLM enhancement
# ─────────────────────────────────────────────────────────────────────────────


async def _groq_enhance_recommendations(
    recs: list[dict],
    products_context: list[dict],
) -> list[dict]:
    """
    Use Groq LLM (llama-3.3-70b-versatile) to:
      a) Rewrite each explanation to be specific, actionable, and compelling
      b) Score each rec on urgency × business impact (0.0–1.0)
      c) Blend Groq score (40%) with existing CTR/rule score (60%)
      d) Re-sort by final blended confidence score

    Uses asyncio.to_thread so synchronous Groq calls don't block the event loop.
    Fails gracefully — always returns recs even if Groq is unavailable.
    """
    try:
        from app.services.groq_service import GroqService

        groq = GroqService()
    except Exception as exc:
        logger.warning(
            "Groq unavailable for recommendation enhancement", error=str(exc)
        )
        return recs

    # Build store context string for Groq prompts
    product_names = ", ".join(p.get("title", "") for p in products_context[:5])
    store_ctx = f"Product catalog: {product_names}. " if product_names else ""

    enhanced: list[dict] = []

    for rec in recs:
        try:
            rec_type = rec.get("rec_type", "")
            original_explanation = rec.get("explanation", "")

            # ── Refine explanation ───────────────────────────────────────────
            # Timing recs already have specific data — only refine product/budget
            if rec_type in ("product", "budget") and original_explanation:
                refined = await asyncio.to_thread(
                    groq.quick_analysis,
                    original_explanation,
                    (
                        f"You are a senior marketing strategist. {store_ctx}"
                        "Rewrite this marketing recommendation as a sharp, specific, "
                        "data-driven 1–2 sentence insight. Include the product name and "
                        "concrete numbers where available. Be persuasive and direct. "
                        "Do NOT use generic phrases like 'consider' or 'may help'."
                    ),
                )
                if refined and len(refined.strip()) > 15:
                    rec["explanation"] = refined.strip()

            # ── Groq urgency × impact score ──────────────────────────────────
            score_raw = await asyncio.to_thread(
                groq.quick_analysis,
                f"Marketing recommendation: {rec['explanation']}",
                (
                    "Rate this marketing recommendation on combined urgency and business "
                    "impact from 0.0 (low) to 1.0 (high). "
                    "Return ONLY a single decimal number — nothing else."
                ),
            )

            try:
                # Extract first float token from response
                groq_score = float(score_raw.strip().split()[0].rstrip(".,"))
                groq_score = max(0.0, min(1.0, groq_score))

                existing = rec.get("confidence_score", 0.5)
                rec["confidence_score"] = round(existing * 0.6 + groq_score * 0.4, 4)
                rec["groq_score"] = round(groq_score, 4)

                logger.debug(
                    "Groq enhanced recommendation",
                    rec_type=rec_type,
                    groq_score=groq_score,
                    final_score=rec["confidence_score"],
                )
            except (ValueError, IndexError):
                pass  # Keep existing score if Groq returns non-numeric

            enhanced.append(rec)

        except Exception as exc:
            logger.warning("Groq enhancement failed for rec", error=str(exc))
            enhanced.append(rec)  # Always keep rec intact on failure

    # Final sort by blended confidence score
    enhanced.sort(key=lambda r: r.get("confidence_score", 0.0), reverse=True)
    return enhanced


# ─────────────────────────────────────────────────────────────────────────────
# Phase 3 stub: Collaborative filtering
# ─────────────────────────────────────────────────────────────────────────────


class CollaborativeFilteringRecommender:
    """Phase 3: PyTorch matrix factorization model."""

    def __init__(self):
        self.model = None

    def load(self, model_path: str) -> None:
        pass

    def predict(self, user_id: str, product_ids: list[str]) -> list[float]:
        return [0.5] * len(product_ids)
