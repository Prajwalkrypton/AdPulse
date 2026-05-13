"""
Workflow Session Router

POST   /api/v1/workflow/sessions            — create a new workflow session
GET    /api/v1/workflow/sessions/{id}       — get session (restore on reload)
PUT    /api/v1/workflow/sessions/{id}/step  — advance / update a step
DELETE /api/v1/workflow/sessions/{id}       — abandon session

State machine:
  market_select → ingest → brief → templates → generate → gallery

Checkpoint is saved to Supabase on each step completion.
Redis caches session state with 24hr TTL.
"""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.config import settings
from app.db.redis_client import redis_client
from app.db.supabase_client import supabase
from app.services.clerk_auth import get_current_user

router = APIRouter(prefix="/workflow", tags=["Workflow Engine"])

SESSION_CACHE_TTL = 86_400   # 24 hours

STEPS = [
    "market_select",
    "ingest",
    "brief",
    "templates",
    "generate",
    "gallery",
]


def _session_key(session_id: str) -> str:
    return f"session:{session_id}"


async def _get_cached_session(session_id: str) -> Optional[dict]:
    try:
        raw = await redis_client.get(_session_key(session_id))
        return json.loads(raw) if raw else None
    except Exception:
        return None


async def _write_cached_session(session_id: str, data: dict) -> None:
    try:
        await redis_client.set(_session_key(session_id), json.dumps(data), ttl=SESSION_CACHE_TTL)
    except Exception:
        pass


class CreateSessionRequest(BaseModel):
    market_id: str
    user_id: Optional[str] = None


class StepUpdateRequest(BaseModel):
    step: str                           # step id being completed
    step_data: dict = {}                # data produced by the step (brief text, template id, etc.)


@router.post("/sessions")
async def create_session(
    payload: CreateSessionRequest,
    _user: str = Depends(get_current_user),
):
    """Create a new workflow session. Sets market_id, clears all prior state."""
    session_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()

    session = {
        "id":              session_id,
        "market_id":       payload.market_id,
        "user_id":         payload.user_id or _user,
        "current_step":    "market_select",
        "completed_steps": [],
        "session_data":    {},
        "status":          "active",
        "created_at":      now,
        "updated_at":      now,
    }

    # Persist to Supabase
    if supabase is not None and not settings.use_mock_data:
        try:
            supabase.table("workflow_sessions").insert({
                "id":              session_id,
                "market_id":       payload.market_id,
                "user_id":         payload.user_id or _user,
                "current_step":    "market_select",
                "completed_steps": [],
                "session_data":    {},
                "status":          "active",
                "created_at":      now,
                "updated_at":      now,
            }).execute()
        except Exception:
            pass

    # Cache in Redis
    await _write_cached_session(session_id, session)
    return session


@router.get("/sessions/{session_id}")
async def get_session(
    session_id: str,
    _user: str = Depends(get_current_user),
):
    """Fetch session state — Redis first, Supabase fallback."""
    # Redis first
    cached = await _get_cached_session(session_id)
    if cached:
        return cached

    # Supabase fallback
    if supabase is None or settings.use_mock_data:
        raise HTTPException(status_code=404, detail="Session not found")

    result = (
        supabase.table("workflow_sessions")
        .select("*")
        .eq("id", session_id)
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Session not found")

    session = result.data
    # Re-cache
    await _write_cached_session(session_id, session)
    return session


@router.put("/sessions/{session_id}/step")
async def advance_step(
    session_id: str,
    payload: StepUpdateRequest,
    _user: str = Depends(get_current_user),
):
    """
    Mark a step as complete and advance to the next.
    Back-navigation is allowed; going back clears all downstream completed steps.
    """
    if payload.step not in STEPS:
        raise HTTPException(status_code=400, detail=f"Unknown step: {payload.step}. Valid: {STEPS}")

    # Load existing session
    session = await _get_cached_session(session_id)
    if not session and supabase is not None:
        result = (
            supabase.table("workflow_sessions")
            .select("*")
            .eq("id", session_id)
            .single()
            .execute()
        )
        session = result.data if result.data else None

    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    step_idx = STEPS.index(payload.step)

    # Going backward: clear downstream completed steps + data
    if payload.step in session.get("completed_steps", []):
        downstream = STEPS[step_idx + 1:]
        session["completed_steps"] = [
            s for s in session.get("completed_steps", [])
            if s not in downstream
        ]
        for s in downstream:
            session.get("session_data", {}).pop(s, None)

    # Mark step complete and merge step data
    completed = session.get("completed_steps", [])
    if payload.step not in completed:
        completed.append(payload.step)
    session["completed_steps"] = completed

    if payload.step_data:
        session.setdefault("session_data", {})[payload.step] = payload.step_data

    # Advance current_step to the next step
    next_idx = min(step_idx + 1, len(STEPS) - 1)
    session["current_step"] = STEPS[next_idx]
    session["updated_at"] = datetime.now(timezone.utc).isoformat()

    # If gallery is completed, mark session done
    if payload.step == "gallery":
        session["status"] = "completed"

    # Persist to Redis
    await _write_cached_session(session_id, session)

    # Checkpoint to Supabase
    if supabase is not None and not settings.use_mock_data:
        try:
            supabase.table("workflow_sessions").update({
                "current_step":    session["current_step"],
                "completed_steps": session["completed_steps"],
                "session_data":    session["session_data"],
                "status":          session["status"],
                "updated_at":      session["updated_at"],
            }).eq("id", session_id).execute()
        except Exception:
            pass

    return session


@router.delete("/sessions/{session_id}")
async def abandon_session(
    session_id: str,
    _user: str = Depends(get_current_user),
):
    """Mark a session as abandoned."""
    try:
        await redis_client.delete(_session_key(session_id))
    except Exception:
        pass

    if supabase is not None and not settings.use_mock_data:
        try:
            supabase.table("workflow_sessions").update(
                {"status": "abandoned"}
            ).eq("id", session_id).execute()
        except Exception:
            pass

    return {"abandoned": True, "session_id": session_id}


@router.get("/steps")
async def get_step_definitions(_user: str = Depends(get_current_user)):
    """Return the ordered step definitions for the workflow wizard."""
    return {
        "steps": [
            {"id": "market_select", "label": "Choose Market",   "description": "Select the market to create ads for"},
            {"id": "ingest",        "label": "Add Content",     "description": "Upload brand materials to the knowledge base"},
            {"id": "brief",         "label": "Write Brief",     "description": "Describe the campaign objective"},
            {"id": "templates",     "label": "Pick Template",   "description": "AI generates template variants from your knowledge base"},
            {"id": "generate",      "label": "Generate Ad",     "description": "Generate ad images and copy from the selected template"},
            {"id": "gallery",       "label": "Review Gallery",  "description": "Download or publish your generated ads"},
        ]
    }
