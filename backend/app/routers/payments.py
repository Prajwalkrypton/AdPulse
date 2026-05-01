"""Razorpay subscription and webhook endpoints."""
from fastapi import APIRouter, HTTPException, Request, Header
from uuid import UUID
from typing import Optional
from app.models.payments import CreateSubscriptionRequest, SubscriptionStatusResponse
from app.db.supabase_client import supabase
from app.config import settings
import hashlib
import hmac

router = APIRouter(prefix="/payments", tags=["Payments"])

# Razorpay plan IDs — create these in your Razorpay dashboard
PLAN_IDS = {
    "pro_monthly":       "plan_REPLACE_PRO_MONTHLY",
    "pro_yearly":        "plan_REPLACE_PRO_YEARLY",
    "enterprise_monthly": "plan_REPLACE_ENT_MONTHLY",
    "enterprise_yearly":  "plan_REPLACE_ENT_YEARLY",
}


@router.post("/create-subscription")
async def create_subscription(payload: CreateSubscriptionRequest):
    """Create a Razorpay subscription and return the subscription ID."""
    plan_id = PLAN_IDS.get(payload.plan)
    if not plan_id:
        raise HTTPException(status_code=400, detail=f"Unknown plan: {payload.plan}")

    from app.services.razorpay_service import RazorpayService
    rp = RazorpayService()
    sub = await rp.create_subscription(user_id=str(payload.user_id), plan_id=plan_id)

    # Persist to Supabase
    supabase.table("subscriptions").insert({
        "user_id": str(payload.user_id),
        "razorpay_subscription_id": sub["id"],
        "plan": payload.plan,
        "status": "created",
    }).execute()

    return {"razorpay_subscription_id": sub["id"], "plan": payload.plan}


@router.get("/status/{user_id}", response_model=SubscriptionStatusResponse)
async def get_subscription_status(user_id: UUID):
    """Get current subscription status for a user."""
    result = (
        supabase.table("subscriptions")
        .select("*")
        .eq("user_id", str(user_id))
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if not result.data:
        return {
            "user_id": str(user_id),
            "plan": "free",
            "status": "active",
            "current_period_end": None,
            "razorpay_subscription_id": None,
        }
    return result.data[0]


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: Optional[str] = Header(None),
):
    """Handle Razorpay webhook events."""
    body = await request.body()

    # Verify signature
    expected = hmac.new(
        settings.razorpay_key_secret.encode(),
        body,
        hashlib.sha256,
    ).hexdigest()
    if x_razorpay_signature != expected:
        raise HTTPException(status_code=400, detail="Invalid signature")

    import json
    event = json.loads(body)
    event_type = event.get("event")
    payload_data = event.get("payload", {})

    if event_type in ("subscription.activated", "subscription.charged"):
        sub = payload_data.get("subscription", {}).get("entity", {})
        supabase.table("subscriptions").update({"status": "active"}).eq(
            "razorpay_subscription_id", sub.get("id")
        ).execute()
        # Update users.plan
        # ...

    elif event_type == "subscription.cancelled":
        sub = payload_data.get("subscription", {}).get("entity", {})
        supabase.table("subscriptions").update({"status": "cancelled"}).eq(
            "razorpay_subscription_id", sub.get("id")
        ).execute()

    elif event_type == "payment.failed":
        pass  # Notify user via email (Phase 5)

    return {"received": True}
