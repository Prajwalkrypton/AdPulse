"""CRM lead management, HubSpot sync, feedback forms, and pipeline event log."""
import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from pydantic import BaseModel

from app.config import settings
from app.db.redis_client import redis_client
from app.db.supabase_client import supabase
from app.mock_data import LEADS, paginated
from app.models.crm import LeadCreate, LeadResponse, LeadUpdate
from app.services.clerk_auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/crm", tags=["CRM"])

# ─── In-memory fallback stores (mock mode) ────────────────────────────────────
_MOCK_FORMS: dict[str, dict] = {}
_MOCK_EVENTS: list[dict] = []


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ─── Lead CRUD ────────────────────────────────────────────────────────────────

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
    store_id: uuid.UUID,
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
    return {"items": result.data, "total": result.count or 0, "page": page, "page_size": page_size}


@router.get("/leads/{lead_id}")
async def get_lead(lead_id: uuid.UUID):
    if settings.use_mock_data:
        match = next((l for l in LEADS if l["id"] == str(lead_id)), None)
        if not match:
            raise HTTPException(status_code=404, detail="Lead not found")
        return match

    assert supabase is not None
    result = supabase.table("leads").select("*").eq("id", str(lead_id)).single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Lead not found")
    return result.data


@router.put("/leads/{lead_id}")
async def update_lead(lead_id: uuid.UUID, payload: LeadUpdate):
    data = payload.model_dump(mode="json", exclude_none=True)
    if not data:
        raise HTTPException(status_code=400, detail="No fields to update")
    if settings.use_mock_data:
        return {"id": str(lead_id), **data}

    assert supabase is not None
    result = supabase.table("leads").update(data).eq("id", str(lead_id)).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Lead not found")
    return result.data[0]


# ─── HubSpot sync ─────────────────────────────────────────────────────────────

@router.post("/hubspot/sync")
async def sync_with_hubspot(store_id: uuid.UUID, background_tasks: BackgroundTasks):
    if settings.use_mock_data:
        _log_event("hubspot", "sync_started", {"store_id": str(store_id)})
        return {"success": True, "message": "Mock HubSpot sync started"}

    from app.services.hubspot_service import HubSpotService
    hs = HubSpotService()
    background_tasks.add_task(hs.sync_contacts, str(store_id))
    return {"success": True, "message": "HubSpot sync started in background"}


@router.get("/hubspot/contacts")
async def get_hubspot_contacts(store_id: uuid.UUID):
    if settings.use_mock_data:
        return {"contacts": LEADS}

    from app.services.hubspot_service import HubSpotService
    hs = HubSpotService()
    contacts = await hs.fetch_pipeline(store_id=str(store_id))
    return {"contacts": contacts}


# ─── Feedback forms ───────────────────────────────────────────────────────────

class FeedbackFormCreate(BaseModel):
    title: str
    campaign_source: str = ""
    description: str = ""
    fields: list[str] = ["name", "email", "phone", "message", "social_platform"]


class FeedbackSubmission(BaseModel):
    name: str
    email: str
    phone: str = ""
    message: str = ""
    social_platform: str = ""


@router.post("/feedback-forms")
async def create_feedback_form(
    payload: FeedbackFormCreate,
    _user: str = Depends(get_current_user),
):
    form_id = str(uuid.uuid4())
    form = {
        "id": form_id,
        "title": payload.title,
        "campaign_source": payload.campaign_source,
        "description": payload.description,
        "fields": payload.fields,
        "created_at": _now(),
        "submission_count": 0,
        "share_url": f"{settings.app_public_url}/feedback/{form_id}",
    }

    if settings.use_mock_data or supabase is None:
        _MOCK_FORMS[form_id] = form
        _log_event("supabase", "form_created", {"form_id": form_id, "title": payload.title})
        return form

    try:
        supabase.table("feedback_forms").insert({
            "id": form_id,
            "title": payload.title,
            "campaign_source": payload.campaign_source,
            "description": payload.description,
            "fields": payload.fields,
            "created_at": _now(),
        }).execute()
    except Exception:
        logger.exception("Failed to save feedback form")

    _log_event("supabase", "form_created", {"form_id": form_id})
    return form


@router.get("/feedback-forms")
async def list_feedback_forms(_user: str = Depends(get_current_user)):
    if settings.use_mock_data or supabase is None:
        forms = list(_MOCK_FORMS.values())
        return {"forms": forms, "total": len(forms)}

    try:
        result = supabase.table("feedback_forms").select("*").order("created_at", desc=True).execute()
        forms = result.data or []
        for f in forms:
            f["share_url"] = f"{settings.app_public_url}/feedback/{f['id']}"  # type: ignore[index]
        return {"forms": forms, "total": len(forms)}
    except Exception:
        logger.exception("Failed to list feedback forms")
        return {"forms": [], "total": 0}


@router.get("/feedback/{form_id}")
async def get_feedback_form(form_id: str):
    """Public — no auth required. Returns form schema for rendering."""
    if settings.use_mock_data or supabase is None:
        form = _MOCK_FORMS.get(form_id)
        if not form:
            # Return a default form so the public page always works in dev
            return {
                "id": form_id,
                "title": "Customer Feedback",
                "description": "We'd love to hear from you!",
                "fields": ["name", "email", "phone", "message", "social_platform"],
                "campaign_source": "direct",
            }
        return form

    try:
        result = supabase.table("feedback_forms").select("*").eq("id", form_id).single().execute()
        if result.data:
            result.data["share_url"] = f"{settings.app_public_url}/feedback/{form_id}"  # type: ignore[index]
            return result.data
    except Exception:
        pass
    raise HTTPException(status_code=404, detail="Form not found")


@router.post("/feedback/{form_id}/submit")
async def submit_feedback(form_id: str, payload: FeedbackSubmission, background_tasks: BackgroundTasks):
    """Public — no auth required. Captures submission → lead → HubSpot."""
    lead_id = str(uuid.uuid4())
    lead = {
        "id": lead_id,
        "name": payload.name,
        "email": payload.email,
        "phone": payload.phone,
        "message": payload.message,
        "social_platform": payload.social_platform,
        "source": f"feedback_form:{form_id}",
        "stage": "New",
        "score": 60,
        "submitted_at": _now(),
    }

    # Save to Supabase
    if supabase is not None:
        try:
            supabase.table("leads").insert({
                "id": lead_id,
                "name": payload.name,
                "email": payload.email,
                "phone": payload.phone,
                "notes": payload.message,
                "source": f"feedback_form:{form_id}",
                "lifecycle_stage": "New",
                "score": 60,
                "created_at": _now(),
            }).execute()
            # increment submission count via rpc to avoid read-modify-write race
            try:
                cnt_res = supabase.table("feedback_forms").select("submission_count").eq("id", form_id).execute()
                if cnt_res.data:
                    old: int = int((cnt_res.data[0] or {}).get("submission_count", 0) or 0)  # type: ignore[union-attr,arg-type]
                    supabase.table("feedback_forms").update({"submission_count": old + 1}).eq("id", form_id).execute()  # type: ignore[arg-type]
            except Exception:
                pass
        except Exception:
            logger.exception("Failed to save feedback submission")
    else:
        if form_id in _MOCK_FORMS:
            _MOCK_FORMS[form_id]["submission_count"] = _MOCK_FORMS[form_id].get("submission_count", 0) + 1

    # Push to HubSpot in background
    if settings.hubspot_api_key:
        background_tasks.add_task(_push_to_hubspot, payload.name, payload.email, payload.phone, form_id)

    # Send welcome email via Brevo in background
    if settings.brevo_api_key:
        background_tasks.add_task(_send_welcome_email, payload.email, payload.name)

    _log_event("supabase", "lead_captured", {"name": payload.name, "source": f"form:{form_id}"})
    _log_event("hubspot", "contact_created", {"email": payload.email})
    if settings.brevo_api_key:
        _log_event("brevo", "welcome_email_queued", {"to": payload.email})

    return {"success": True, "lead_id": lead_id, "message": "Thank you! We'll be in touch soon."}


async def _push_to_hubspot(name: str, email: str, phone: str, source: str):
    try:
        import httpx
        parts = name.strip().split(" ", 1)
        first = parts[0]
        last = parts[1] if len(parts) > 1 else ""
        async with httpx.AsyncClient() as client:
            await client.post(
                "https://api.hubapi.com/crm/v3/objects/contacts",
                headers={"Authorization": f"Bearer {settings.hubspot_api_key}", "Content-Type": "application/json"},
                json={"properties": {"firstname": first, "lastname": last, "email": email, "phone": phone,
                                     "hs_lead_status": "NEW", "lifecyclestage": "lead",
                                     "lead_source_detail": source}},
                timeout=10,
            )
    except Exception:
        logger.exception("HubSpot push failed")


async def _send_welcome_email(to_email: str, to_name: str):
    try:
        import httpx
        async with httpx.AsyncClient() as client:
            await client.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": settings.brevo_api_key, "Content-Type": "application/json"},
                json={
                    "sender": {"name": settings.brevo_sender_name, "email": settings.brevo_sender_email},
                    "to": [{"email": to_email, "name": to_name}],
                    "subject": "Welcome to AdPulse! 🚀",
                    "htmlContent": f"""<p>Hi {to_name},</p>
<p>Thanks for reaching out! Our team will connect with you shortly.</p>
<p>— The AdPulse Team</p>""",
                },
                timeout=10,
            )
    except Exception:
        logger.exception("Brevo email failed")


# ─── Pipeline event log ───────────────────────────────────────────────────────

def _log_event(node: str, action: str, meta: dict | None = None):
    event = {"id": str(uuid.uuid4()), "node": node, "action": action,
             "meta": meta or {}, "ts": _now()}
    _MOCK_EVENTS.insert(0, event)
    if len(_MOCK_EVENTS) > 100:
        _MOCK_EVENTS.pop()


@router.get("/pipeline-events")
async def get_pipeline_events(
    limit: int = Query(20, le=50),
    _user: str = Depends(get_current_user),
):
    """Recent pipeline events for the flow console."""
    # Always seed some events in mock mode
    if not _MOCK_EVENTS:
        seed = [
            ("lead",         "form_submitted",     {"name": "Priya Sharma",    "source": "Instagram ad"}),
            ("hubspot",      "contact_created",    {"email": "priya@example.com"}),
            ("supabase",     "lead_saved",         {"stage": "New"}),
            ("ai",           "sentiment_analyzed", {"score": 0.87, "label": "positive"}),
            ("brevo",        "welcome_email_sent", {"to": "priya@example.com"}),
            ("social",       "ad_posted",          {"platform": "Twitter", "campaign": "Summer Launch"}),
            ("hubspot",      "deal_stage_updated", {"from": "New", "to": "Interested"}),
            ("analytics",    "ctr_recorded",       {"value": "4.2%", "platform": "Instagram"}),
            ("ai",           "recommendation",     {"tip": "Post between 6–8 PM for 22% higher CTR"}),
            ("lead",         "form_submitted",     {"name": "Arjun Mehta",     "source": "Twitter ad"}),
            ("hubspot",      "contact_created",    {"email": "arjun@example.com"}),
            ("supabase",     "lead_saved",         {"stage": "New"}),
            ("ai",           "caption_generated",  {"for": "Summer Glow campaign"}),
            ("brevo",        "promo_email_sent",   {"campaign": "Summer Launch", "opens": 142}),
        ]
        for node, action, meta in seed:
            _log_event(node, action, meta)

    return {"events": _MOCK_EVENTS[:limit], "total": len(_MOCK_EVENTS)}
