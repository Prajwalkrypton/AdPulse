"""Razorpay payment service."""
import asyncio
import hmac
import hashlib
import razorpay
from app.config import settings
import structlog

logger = structlog.get_logger()


class RazorpayService:
    def __init__(self):
        self.client = razorpay.Client(
            auth=(settings.razorpay_key_id, settings.razorpay_key_secret)
        )

    async def create_subscription(self, user_id: str, plan_id: str) -> dict:
        params = {
            "plan_id": plan_id,
            "total_count": 12,
            "quantity": 1,
            "notes": {"adpulse_user_id": user_id},
        }
        try:
            subscription = await asyncio.to_thread(self.client.subscription.create, params)
        except Exception as exc:
            logger.error("Razorpay API error", error=str(exc))
            raise RuntimeError(f"Razorpay error: {exc}") from exc
        logger.info("Razorpay subscription created", sub_id=subscription["id"])
        return subscription

    def verify_payment(self, payment_id: str, subscription_id: str, signature: str) -> bool:
        generated = hmac.new(
            settings.razorpay_key_secret.encode(),
            f"{payment_id}|{subscription_id}".encode(),
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(generated, signature)

    async def cancel_subscription(self, subscription_id: str) -> dict:
        return await asyncio.to_thread(self.client.subscription.cancel, subscription_id)

    async def fetch_subscription(self, subscription_id: str) -> dict:
        return await asyncio.to_thread(self.client.subscription.fetch, subscription_id)
