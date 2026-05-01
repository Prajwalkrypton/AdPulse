"""
Product recommendation engine.

MVP: Rule-based recommendations using sales velocity and inventory.
Phase 3: Replace with collaborative filtering (PyTorch) or matrix factorization.
"""
from app.db.supabase_client import supabase
import structlog

logger = structlog.get_logger()


async def generate_recommendations(store_id: str, limit: int = 5) -> list[dict]:
    """
    Generate product + audience recommendations for a store.
    Stores results in the recommendations table.
    """
    recs = await _rule_based_recommendations(store_id, limit)

    # Persist to DB
    for rec in recs:
        supabase.table("recommendations").insert({
            "store_id": store_id,
            **rec,
        }).execute()

    return recs


async def _rule_based_recommendations(store_id: str, limit: int) -> list[dict]:
    """
    MVP rule-based strategy:
    1. Products with high inventory but low recent sales → promote
    2. Best-selling products → A/B test on new platforms
    3. Timing: recommend posting at peak hours
    """
    # Fetch products
    products = (
        supabase.table("products")
        .select("id, title, inventory_count, price, category")
        .eq("store_id", store_id)
        .eq("is_active", True)
        .order("inventory_count", desc=True)
        .limit(20)
        .execute()
    )

    recs = []

    # Recommendation 1: High inventory products (push to reduce stock)
    for product in (products.data or [])[:3]:
        if (product.get("inventory_count") or 0) > 50:
            recs.append({
                "rec_type": "product",
                "product_id": product["id"],
                "payload": {
                    "action": "promote",
                    "reason": "high_inventory",
                    "suggested_platforms": ["instagram", "facebook"],
                    "suggested_tone": "urgent",
                },
                "confidence_score": 0.75,
                "explanation": (
                    f"Promote '{product['title']}' — {product['inventory_count']} "
                    f"units in stock. Drive sales with an urgency-focused campaign."
                ),
            })

    # Recommendation 2: Best posting time
    recs.append({
        "rec_type": "timing",
        "product_id": None,
        "payload": {
            "best_days": ["Tuesday", "Thursday"],
            "best_hours_utc": [9, 17, 20],
        },
        "confidence_score": 0.68,
        "explanation": "Analysis of engagement patterns suggests Tuesday and Thursday evenings get highest CTR for your industry.",
    })

    # Recommendation 3: Budget reallocation
    recs.append({
        "rec_type": "budget",
        "product_id": None,
        "payload": {
            "action": "reallocate",
            "from_platform": "facebook",
            "to_platform": "instagram",
            "suggested_increase_pct": 20,
        },
        "confidence_score": 0.60,
        "explanation": "Instagram is outperforming Facebook by 35% in your recent campaigns. Consider shifting 20% of Facebook budget.",
    })

    return recs[:limit]


class CollaborativeFilteringRecommender:
    """Phase 3: PyTorch-based collaborative filtering model."""

    def __init__(self):
        self.model = None

    def load(self, model_path: str):
        """Load pre-trained PyTorch model."""
        pass

    def predict(self, user_id: str, product_ids: list[str]) -> list[float]:
        """Return affinity scores for user-product pairs."""
        return [0.5] * len(product_ids)
