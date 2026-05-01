"""Campaign CRUD, scheduling, and publishing endpoints."""
from fastapi import APIRouter, HTTPException, Query
from uuid import UUID
from typing import Optional
from app.models.campaigns import CampaignCreate, CampaignUpdate, CampaignResponse
from app.db.supabase_client import supabase
from app.config import settings
from app.mock_data import CAMPAIGNS, paginated

router = APIRouter(prefix="/campaigns", tags=["Campaigns"])


@router.post("", response_model=dict)
async def create_campaign(payload: CampaignCreate):
    """Create a new campaign in draft state."""
    data = payload.model_dump(mode="json", exclude_none=True)
    if settings.use_mock_data:
        return {"id": f"mock-{len(CAMPAIGNS) + 1}", "status": "Draft", **data}
    assert supabase is not None
    result = supabase.table("campaigns").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create campaign")
    return result.data[0]


@router.get("")
async def list_campaigns(
    store_id: UUID,
    status: Optional[str] = Query(None),
    platform: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    """List campaigns for a store with optional filters."""
    if settings.use_mock_data:
        items = CAMPAIGNS
        if status:
            items = [c for c in items if c["status"].lower() == status.lower()]
        if platform:
            items = [c for c in items if platform in c.get("platforms", [])]
        return paginated(items, page, page_size)

    assert supabase is not None
    offset = (page - 1) * page_size
    query = (
        supabase.table("campaigns")
        .select("*, campaign_variants(*)", count="exact")
        .eq("store_id", str(store_id))
        .order("created_at", desc=True)
        .range(offset, offset + page_size - 1)
    )
    if status:
        query = query.eq("status", status)

    result = query.execute()
    return {
        "items": result.data,
        "total": result.count or 0,
        "page": page,
        "page_size": page_size,
        "has_next": (result.count or 0) > offset + page_size,
    }


@router.get("/{campaign_id}")
async def get_campaign(campaign_id: UUID):
    """Get campaign detail including all variants."""
    if settings.use_mock_data:
        match = next((c for c in CAMPAIGNS if c["id"] == str(campaign_id)), None)
        if not match:
            raise HTTPException(status_code=404, detail="Campaign not found")
        return match

    assert supabase is not None
    result = (
        supabase.table("campaigns")
        .select("*, campaign_variants(*)")
        .eq("id", str(campaign_id))
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return result.data


@router.put("/{campaign_id}")
async def update_campaign(campaign_id: UUID, payload: CampaignUpdate):
    """Update campaign fields."""
    data = payload.model_dump(mode="json", exclude_none=True)
    if not data:
        raise HTTPException(status_code=400, detail="No fields to update")
    if settings.use_mock_data:
        return {"id": str(campaign_id), **data}

    assert supabase is not None
    result = (
        supabase.table("campaigns")
        .update(data)
        .eq("id", str(campaign_id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return result.data[0]


@router.post("/{campaign_id}/publish")
async def publish_campaign(campaign_id: UUID):
    """
    Publish campaign variants to all selected platforms.
    Creates Celery tasks for async publishing.
    """
    if settings.use_mock_data:
        return {"success": True, "message": "Mock campaign publishing queued", "campaign_id": str(campaign_id)}

    assert supabase is not None
    campaign = (
        supabase.table("campaigns")
        .select("*, campaign_variants(*)")
        .eq("id", str(campaign_id))
        .single()
        .execute()
    )
    if not campaign.data:
        raise HTTPException(status_code=404, detail="Campaign not found")

    if campaign.data["status"] not in ("draft", "scheduled"):
        raise HTTPException(
            status_code=400,
            detail=f"Cannot publish campaign with status '{campaign.data['status']}'"
        )

    # Update status to active
    supabase.table("campaigns").update({"status": "active"}).eq(
        "id", str(campaign_id)
    ).execute()

    # Dispatch Celery publishing tasks (implementation in Phase 5)
    # from app.tasks.publishing import publish_to_platforms
    # publish_to_platforms.delay(str(campaign_id))

    return {"success": True, "message": "Campaign publishing queued", "campaign_id": str(campaign_id)}


@router.post("/{campaign_id}/pause")
async def pause_campaign(campaign_id: UUID):
    """Pause an active campaign."""
    if settings.use_mock_data:
        return {"success": True, "campaign_id": str(campaign_id)}

    assert supabase is not None
    result = (
        supabase.table("campaigns")
        .update({"status": "paused"})
        .eq("id", str(campaign_id))
        .eq("status", "active")
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=400, detail="Campaign not found or not active")
    return {"success": True, "campaign_id": str(campaign_id)}
