"""Razorpay subscription and webhook endpoints."""
from fastapi import APIRouter, HTTPException, Request, Header, Depends
from typing import Optional
from app.models.payments import CreateSubscriptionRequest, SubscriptionStatusResponse
from app.db.supabase_client import supabase
from app.config import settings
from app.services.clerk_auth import get_current_user
import hashlib
import hmac

router = APIRouter(prefix="/payments", tags=["Payments"])


def _plan_ids() -> dict[str, str]:
    return {"pro_monthly": settings.razorpay_plan_pro_monthly}


@router.post("/create-subscription")
async def create_subscription(payload: CreateSubscriptionRequest, current_user: str = Depends(get_current_user)):
    """Create a Razorpay subscription and return the subscription ID."""
    # Use authenticated user id to avoid spoofing
    user_id = str(payload.user_id) if getattr(payload, "user_id", None) else current_user
    if user_id != current_user:
        user_id = current_user

    if settings.use_mock_data or not settings.razorpay_key_id.startswith("rzp_"):
        return {
            "razorpay_subscription_id": f"sub_mock_{payload.plan}",
            "plan": payload.plan,
            "key_id": settings.razorpay_key_id,
        }

    plan_id = _plan_ids().get(payload.plan)
    if not plan_id:
        raise HTTPException(
            status_code=400,
            detail=f"Plan '{payload.plan}' is not available yet.",
        )

    from app.services.razorpay_service import RazorpayService
    rp = RazorpayService()
    try:
        sub = await rp.create_subscription(user_id=user_id, plan_id=plan_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    if supabase is not None:
        supabase.table("subscriptions").insert({
            "user_id": user_id,
            "razorpay_subscription_id": sub["id"],
            "plan": payload.plan,
            "status": "created",
        }).execute()

    return {"razorpay_subscription_id": sub["id"], "plan": payload.plan, "key_id": settings.razorpay_key_id}


@router.get("/status/{user_id}", response_model=SubscriptionStatusResponse)
async def get_subscription_status(user_id: str, current_user: str = Depends(get_current_user)):
    """Get current subscription status for a user. Users may only query their own status."""
    if current_user != user_id:
        raise HTTPException(status_code=403, detail="Forbidden: can only query own subscription status")
    free_response = {
        "user_id": str(user_id),
        "plan": "free",
        "status": "active",
        "current_period_end": None,
        "razorpay_subscription_id": None,
    }

    if supabase is None:
        return free_response

    try:
        result = (
            supabase.table("subscriptions")
            .select("*")
            .eq("user_id", str(user_id))
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
    except Exception:
        return free_response
    if not result.data:
        return free_response
    return result.data[0]


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: Optional[str] = Header(None),
):
    """Handle Razorpay webhook events."""
    body = await request.body()

    if settings.razorpay_webhook_secret and "REPLACE" not in settings.razorpay_webhook_secret:
        expected = hmac.new(
            settings.razorpay_webhook_secret.encode(),
            body,
            hashlib.sha256,
        ).hexdigest()
        if x_razorpay_signature != expected:
            raise HTTPException(status_code=400, detail="Invalid webhook signature")

    import json
    event = json.loads(body)
    event_type = event.get("event")
    payload_data = event.get("payload", {})

    if supabase is None:
        return {"received": True}

    if event_type in ("subscription.activated", "subscription.charged"):
        sub = payload_data.get("subscription", {}).get("entity", {})
        supabase.table("subscriptions").update({"status": "active"}).eq(
            "razorpay_subscription_id", sub.get("id")
        ).execute()

    elif event_type == "subscription.cancelled":
        sub = payload_data.get("subscription", {}).get("entity", {})
        supabase.table("subscriptions").update({"status": "cancelled"}).eq(
            "razorpay_subscription_id", sub.get("id")
        ).execute()

    elif event_type == "payment.failed":
        pass  # Notify user via email (Phase 5)

    return {"received": True}
