from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from uuid import UUID


class CreateSubscriptionRequest(BaseModel):
    user_id: UUID
    plan: str   # 'pro_monthly', 'pro_yearly', 'enterprise_monthly', 'enterprise_yearly'


class CreateSubscriptionResponse(BaseModel):
    subscription_id: str
    razorpay_subscription_id: str
    payment_link: Optional[str] = None


class SubscriptionStatusResponse(BaseModel):
    user_id: UUID
    plan: str
    status: str
    current_period_end: Optional[datetime]
    razorpay_subscription_id: Optional[str]
