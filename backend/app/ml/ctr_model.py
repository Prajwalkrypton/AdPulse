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
    cache_input = json.dumps({
        "product_id": product.get("id"),
        "platform": platform,
        "tone": tone,
    }, sort_keys=True)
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
    Factors: price tier, platform, tone, campaign objective.
    Phase 3 replaces this with XGBoost inference.
    """
    base = 0.03  # 3% baseline CTR

    # Platform multipliers (based on industry benchmarks)
    platform_mult = {
        "instagram": 1.2,
        "facebook": 1.0,
        "twitter": 0.8,
    }.get(platform, 1.0)

    # Tone multipliers
    tone_mult = {
        "urgent": 1.3,
        "professional": 1.0,
        "casual": 1.1,
        "playful": 1.15,
    }.get(tone, 1.0)

    # Objective multiplier
    objective = campaign.get("objective", "awareness")
    obj_mult = {
        "conversion": 1.4,
        "traffic": 1.2,
        "engagement": 1.1,
        "awareness": 0.9,
    }.get(objective, 1.0)

    score = base * platform_mult * tone_mult * obj_mult
    return round(min(score, 0.99), 4)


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
