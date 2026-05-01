from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime
from uuid import UUID


class LeadCreate(BaseModel):
    store_id: UUID
    campaign_id: Optional[UUID] = None
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    source_platform: Optional[str] = None
    notes: Optional[str] = None


class LeadUpdate(BaseModel):
    lifecycle_stage: Optional[str] = None
    lead_score: Optional[int] = None
    notes: Optional[str] = None
    hubspot_contact_id: Optional[str] = None


class LeadResponse(BaseModel):
    id: UUID
    store_id: UUID
    campaign_id: Optional[UUID]
    name: Optional[str]
    email: Optional[str]
    phone: Optional[str]
    source_platform: Optional[str]
    lifecycle_stage: str
    lead_score: int
    hubspot_contact_id: Optional[str]
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime
