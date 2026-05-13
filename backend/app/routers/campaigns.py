"""Campaign CRUD, scheduling, and publishing endpoints."""

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from app.config import settings
from app.db.supabase_client import supabase
from app.mock_data import CAMPAIGNS, paginated
from app.models.campaigns import CampaignCreate, CampaignUpdate

router = APIRouter(prefix="/campaigns", tags=["Campaigns"])


class VariantUpdate(BaseModel):
    headline: Optional[str] = None
    ad_copy: Optional[str] = None
    cta_text: Optional[str] = None
    image_url: Optional[str] = None
    voiceover_url: Optional[str] = None
    predicted_ctr: Optional[float] = None
    actual_ctr: Optional[float] = None
    impressions: Optional[int] = None
    clicks: Optional[int] = None
    conversions: Optional[int] = None
    is_winner: Optional[bool] = None


@router.post("", response_model=dict)
async def create_campaign(payload: CampaignCreate):
    """Create a new campaign in draft state."""
    data = payload.model_dump(mode="json", exclude_none=True)
    if settings.use_mock_data:
        return {"id": f"mock-{len(CAMPAIGNS) + 1}", "status": "Draft", **data}
    # Ensure safe DB defaults for schemas that require these fields.
    data.setdefault("status", "draft")
    data.setdefault("spent", 0)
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
        .select("*, campaign_variants(*)", count="exact")  # type: ignore[call-overload]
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
    try:
        result = (
            supabase.table("campaigns")
            .select("*, campaign_variants(*)")
            .eq("id", str(campaign_id))
            .single()
            .execute()
        )
    except Exception as exc:
        msg = str(exc)
        if "PGRST116" in msg and "0 rows" in msg:
            raise HTTPException(status_code=404, detail="Campaign not found")
        raise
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
    result = supabase.table("campaigns").update(data).eq("id", str(campaign_id)).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return result.data[0]


@router.delete("/{campaign_id}")
async def delete_campaign(campaign_id: UUID):
    """Delete a campaign and its variants (FK cascade recommended)."""
    if settings.use_mock_data:
        return {"success": True, "campaign_id": str(campaign_id)}

    assert supabase is not None
    result = supabase.table("campaigns").delete().eq("id", str(campaign_id)).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return {"success": True, "campaign_id": str(campaign_id)}


@router.post("/{campaign_id}/publish")
async def publish_campaign(campaign_id: UUID):
    """
    Publish campaign variants to all selected platforms.
    Creates Celery tasks for async publishing.
    """
    if settings.use_mock_data:
        return {
            "success": True,
            "message": "Mock campaign publishing queued",
            "campaign_id": str(campaign_id),
        }

    assert supabase is not None
    try:
        campaign = (
            supabase.table("campaigns")
            .select("*, campaign_variants(*)")
            .eq("id", str(campaign_id))
            .single()
            .execute()
        )
    except Exception as exc:
        msg = str(exc)
        if "PGRST116" in msg and "0 rows" in msg:
            raise HTTPException(status_code=404, detail="Campaign not found")
        raise
    if not campaign.data:
        raise HTTPException(status_code=404, detail="Campaign not found")

    if campaign.data["status"] not in ("draft", "scheduled"):
        raise HTTPException(
            status_code=400,
            detail=f"Cannot publish campaign with status '{campaign.data['status']}'",
        )

    # Update status to active
    supabase.table("campaigns").update({"status": "active"}).eq(
        "id", str(campaign_id)
    ).execute()

    # Dispatch Celery publishing tasks (implementation in Phase 5)
    # from app.tasks.publishing import publish_to_platforms
    # publish_to_platforms.delay(str(campaign_id))

    return {
        "success": True,
        "message": "Campaign publishing queued",
        "campaign_id": str(campaign_id),
    }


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


@router.get("/{campaign_id}/variants")
async def list_variants(campaign_id: UUID):
    if settings.use_mock_data:
        return {"variants": []}

    assert supabase is not None
    result = (
        supabase.table("campaign_variants")
        .select("*")
        .eq("campaign_id", str(campaign_id))
        .order("variant_label")
        .execute()
    )
    return {"variants": result.data or []}


@router.post("/{campaign_id}/variants")
async def create_variant(campaign_id: UUID, payload: VariantUpdate):
    """Save a generated ad as a variant of a campaign."""
    data = payload.model_dump(mode="json", exclude_none=True)
    data["campaign_id"] = str(campaign_id)
    # Ensure a label if missing
    if "variant_label" not in data:
        data["variant_label"] = "AI Variant"

    if settings.use_mock_data:
        return {"id": "mock-variant", **data}

    assert supabase is not None
    result = supabase.table("campaign_variants").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to save variant")
    return result.data[0]


@router.put("/{campaign_id}/variants/{variant_id}")
async def update_variant(campaign_id: UUID, variant_id: UUID, payload: VariantUpdate):
    data = payload.model_dump(mode="json", exclude_none=True)
    if not data:
        raise HTTPException(status_code=400, detail="No fields to update")
    if settings.use_mock_data:
        return {"id": str(variant_id), "campaign_id": str(campaign_id), **data}

    assert supabase is not None
    if data.get("is_winner") is True:
        supabase.table("campaign_variants").update({"is_winner": False}).eq(
            "campaign_id", str(campaign_id)
        ).execute()

    result = (
        supabase.table("campaign_variants")
        .update(data)
        .eq("id", str(variant_id))
        .eq("campaign_id", str(campaign_id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Variant not found")
    return result.data[0]


@router.delete("/{campaign_id}/variants/{variant_id}")
async def delete_variant(campaign_id: UUID, variant_id: UUID):
    if settings.use_mock_data:
        return {"success": True, "variant_id": str(variant_id)}

    assert supabase is not None
    result = (
        supabase.table("campaign_variants")
        .delete()
        .eq("id", str(variant_id))
        .eq("campaign_id", str(campaign_id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Variant not found")
    return {"success": True, "variant_id": str(variant_id)}
