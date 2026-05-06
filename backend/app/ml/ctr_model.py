"""
CTR (Click-Through Rate) prediction model.

MVP: Rule-based scoring using product and campaign features.
Phase 3: Replace with trained XGBoost model loaded from Supabase Storage.

Inference pattern:
  Request → FastAPI → Redis cache check →
    Hit: return cached score
    Miss: run model → cache result → return
"""
import hashlib
import json
from datetime import datetime, timezone
from typing import Optional
from app.db.redis_client import redis_client

CACHE_TTL = 3600  # 1 hour


async def predict_ctr(
    product: dict,
    campaign: dict,
    platform: str,
    tone: str,
) -> float:
    """
    Predict CTR for an ad variant.
    Returns a score between 0.0 and 1.0.
    """
    # Cache key based on inputs
    cache_input = json.dumps(
        {
            "product_id": product.get("id"),
            "platform": platform,
            "tone": tone,
            "price": product.get("price"),
            "inventory_count": product.get("inventory_count"),
            "impressions": product.get("impressions"),
            "clicks": product.get("clicks"),
            "engagement_rate": product.get("engagement_rate"),
            "updated_at": product.get("updated_at"),
            "created_at": product.get("created_at"),
        },
        sort_keys=True,
    )
    cache_key = f"ctr:{hashlib.md5(cache_input.encode()).hexdigest()}"

    cached = await redis_client.get(cache_key)
    if cached:
        return float(cached)

    score = _rule_based_ctr(product, campaign, platform, tone)
    await redis_client.set(cache_key, str(score), ttl=CACHE_TTL)
    return score


def _rule_based_ctr(
    product: dict,
    campaign: dict,
    platform: str,
    tone: str,
) -> float:
    """
    MVP rule-based CTR estimation.
    Factors (MVP): engagement_rate × recency × price_factor.
    Phase 3 replaces this with XGBoost inference.
    """
    engagement_rate = _extract_engagement_rate(product)
    recency = _recency_factor(product)
    price_factor = _price_factor(product)

    # Small multipliers retained for UX variety, but CTR core is the requested formula.
    platform_mult = {
        "instagram": 1.05,
        "facebook": 1.0,
        "twitter": 0.95,
        "linkedin": 0.9,
    }.get((platform or "").lower(), 1.0)
    tone_mult = {
        "urgent": 1.05,
        "professional": 1.0,
        "casual": 1.02,
        "playful": 1.03,
    }.get((tone or "").lower(), 1.0)

    raw = engagement_rate * recency * price_factor * platform_mult * tone_mult
    score = max(0.0001, min(raw, 0.30))
    return round(score, 4)


def _extract_engagement_rate(product: dict) -> float:
    """Derive engagement rate (0–1). Defaults safely if signals are missing."""
    try:
        if product.get("engagement_rate") is not None:
            val = float(product.get("engagement_rate") or 0)
            return max(0.0001, min(val, 0.25))

        impressions = float(product.get("impressions") or 0)
        clicks = float(product.get("clicks") or 0)
        if impressions > 0:
            return max(0.0001, min(clicks / impressions, 0.25))
    except Exception:
        pass
    return 0.035


def _recency_factor(product: dict) -> float:
    """Recent products/campaigns get higher factor. Returns ~0.6–1.2."""
    now = datetime.now(timezone.utc)
    ts = product.get("updated_at") or product.get("created_at")
    if not ts:
        return 1.0

    try:
        if isinstance(ts, str):
            ts_dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        elif isinstance(ts, datetime):
            ts_dt = ts
        else:
            return 1.0

        if ts_dt.tzinfo is None:
            ts_dt = ts_dt.replace(tzinfo=timezone.utc)

        days = max(0.0, (now - ts_dt).total_seconds() / 86400.0)
        if days <= 7:
            return 1.2 - (days / 7.0) * 0.2
        if days <= 30:
            return 1.0 - ((days - 7.0) / 23.0) * 0.3
        return 0.7
    except Exception:
        return 1.0


def _price_factor(product: dict) -> float:
    """MVP price factor. Returns ~0.75–1.15."""
    try:
        price = float(product.get("price") or 0)
        if price <= 0:
            return 0.9
        if price < 500:
            return 0.85
        if price <= 5000:
            return 1.15
        if price <= 15000:
            return 1.0
        return 0.85
    except Exception:
        return 0.9


# -------------------------------------------------------------------------
# Phase 3 stubs — XGBoost model (not yet implemented)
# -------------------------------------------------------------------------

class CTRModel:
    """XGBoost CTR model — to be trained in Phase 3."""

    def __init__(self):
        self.model: Optional[object] = None

    def load(self, model_path: str):
        """Load a pre-trained XGBoost model from disk."""
        # import xgboost as xgb
        # self.model = xgb.XGBClassifier()
        # self.model.load_model(model_path)
        pass

    def predict(self, features: dict) -> float:
        """Run XGBoost inference on feature vector."""
        if self.model is None:
            raise RuntimeError("Model not loaded — call load() first")
        # feature_vector = self._extract_features(features)
        # return float(self.model.predict_proba([feature_vector])[0][1])
        return 0.05  # placeholder

    def _extract_features(self, raw: dict) -> list:
        """Convert raw feature dict to model input vector."""
        return []
