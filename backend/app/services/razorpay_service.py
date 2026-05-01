"""Razorpay payment service."""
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
        """Create a Razorpay subscription for a plan."""
        subscription = self.client.subscription.create({
            "plan_id": plan_id,
            "total_count": 12,   # 12 billing cycles
            "quantity": 1,
            "notes": {"adpulse_user_id": user_id},
        })
        logger.info("Razorpay subscription created", sub_id=subscription["id"])
        return subscription

    def verify_payment(self, payment_id: str, subscription_id: str, signature: str) -> bool:
        """Verify Razorpay payment signature."""
        import hmac
        import hashlib
        generated = hmac.new(
            settings.razorpay_key_secret.encode(),
            f"{payment_id}|{subscription_id}".encode(),
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(generated, signature)

    async def cancel_subscription(self, subscription_id: str) -> dict:
        """Cancel an active subscription."""
        return self.client.subscription.cancel(subscription_id)

    async def fetch_subscription(self, subscription_id: str) -> dict:
        """Fetch subscription details from Razorpay."""
        return self.client.subscription.fetch(subscription_id)
