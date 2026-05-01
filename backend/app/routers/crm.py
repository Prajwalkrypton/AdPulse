"""CRM lead management and HubSpot sync endpoints."""
from fastapi import APIRouter, HTTPException, Query, BackgroundTasks
from uuid import UUID
from typing import Optional
from app.models.crm import LeadCreate, LeadUpdate, LeadResponse
from app.db.supabase_client import supabase
from app.config import settings
from app.mock_data import LEADS, paginated

router = APIRouter(prefix="/crm", tags=["CRM"])


@router.post("/leads", response_model=dict)
async def create_lead(payload: LeadCreate):
    data = payload.model_dump(mode="json", exclude_none=True)
    if settings.use_mock_data:
        return {"id": f"mock-lead-{len(LEADS) + 1}", **data}
    assert supabase is not None
    result = supabase.table("leads").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create lead")
    return result.data[0]


@router.get("/leads")
async def list_leads(
    store_id: UUID,
    lifecycle_stage: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
):
    if settings.use_mock_data:
        items = LEADS
        if lifecycle_stage:
            items = [lead for lead in items if lead["lifecycle_stage"] == lifecycle_stage]
        return paginated(items, page, page_size)

    assert supabase is not None
    offset = (page - 1) * page_size
    query = (
        supabase.table("leads")
        .select("*", count="exact")
        .eq("store_id", str(store_id))
        .order("created_at", desc=True)
        .range(offset, offset + page_size - 1)
    )
    if lifecycle_stage:
        query = query.eq("lifecycle_stage", lifecycle_stage)

    result = query.execute()
    return {
        "items": result.data,
        "total": result.count or 0,
        "page": page,
        "page_size": page_size,
    }


@router.get("/leads/{lead_id}")
async def get_lead(lead_id: UUID):
    if settings.use_mock_data:
        match = next((lead for lead in LEADS if lead["id"] == str(lead_id)), None)
        if not match:
            raise HTTPException(status_code=404, detail="Lead not found")
        return match

    assert supabase is not None
    result = (
        supabase.table("leads")
        .select("*")
        .eq("id", str(lead_id))
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Lead not found")
    return result.data


@router.put("/leads/{lead_id}")
async def update_lead(lead_id: UUID, payload: LeadUpdate):
    """Update lead stage (Kanban drag-drop) or score."""
    data = payload.model_dump(mode="json", exclude_none=True)
    if not data:
        raise HTTPException(status_code=400, detail="No fields to update")
    if settings.use_mock_data:
        return {"id": str(lead_id), **data}

    assert supabase is not None
    result = (
        supabase.table("leads")
        .update(data)
        .eq("id", str(lead_id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Lead not found")
    return result.data[0]


@router.post("/hubspot/sync")
async def sync_with_hubspot(store_id: UUID, background_tasks: BackgroundTasks):
    """Trigger a full bidirectional sync of leads with HubSpot."""
    if settings.use_mock_data:
        return {"success": True, "message": "Mock HubSpot sync started"}

    from app.services.hubspot_service import HubSpotService
    hs = HubSpotService()
    background_tasks.add_task(hs.sync_contacts, str(store_id))
    return {"success": True, "message": "HubSpot sync started in background"}


@router.get("/hubspot/contacts")
async def get_hubspot_contacts(store_id: UUID):
    """Fetch contacts from HubSpot for a store."""
    if settings.use_mock_data:
        return {"contacts": LEADS}

    from app.services.hubspot_service import HubSpotService
    hs = HubSpotService()
    contacts = await hs.fetch_pipeline(store_id=str(store_id))
    return {"contacts": contacts}
