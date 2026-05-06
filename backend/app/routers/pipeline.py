"""Pipeline status and event log endpoints."""
from datetime import datetime, timezone
import socket
import httpx
from fastapi import APIRouter, BackgroundTasks, Query
from typing import Optional
from app.db.supabase_client import supabase
from app.config import settings
from app.mock_data import PIPELINE_HEALTH, PIPELINE_EVENTS, kafka_health_payload

router = APIRouter(prefix="/pipeline", tags=["Pipeline"])


def _probe_kafka_connection() -> dict:
    """
    Lightweight TCP probe for Kafka broker reachability.
    This validates network connectivity, not topic-level correctness.
    """
    checked_at = datetime.now(timezone.utc).isoformat()
    host = settings.kafka_bootstrap_servers.split(",")[0].strip()
    host_name, _, raw_port = host.partition(":")
    port = int(raw_port or "9092")

    if not settings.kafka_enabled:
        return {
            "enabled": False,
            "connected": False,
            "bootstrap_servers": settings.kafka_bootstrap_servers,
            "checked_at": checked_at,
            "error": "Kafka is disabled by configuration",
        }

    try:
        with socket.create_connection(
            (host_name, port), timeout=settings.kafka_health_timeout_seconds
        ):
            return {
                "enabled": True,
                "connected": True,
                "bootstrap_servers": settings.kafka_bootstrap_servers,
                "checked_at": checked_at,
                "error": None,
            }
    except OSError as exc:
        return {
            "enabled": True,
            "connected": False,
            "bootstrap_servers": settings.kafka_bootstrap_servers,
            "checked_at": checked_at,
            "error": str(exc),
        }


async def _probe_airflow_connection() -> dict:
    """Check Airflow webserver health endpoint."""
    checked_at = datetime.now(timezone.utc).isoformat()
    base_url = settings.airflow_base_url.rstrip("/")
    health_url = f"{base_url}/health"

    try:
        async with httpx.AsyncClient(timeout=settings.airflow_health_timeout_seconds) as client:
            response = await client.get(health_url)
        response.raise_for_status()
        payload = response.json()
        return {
            "connected": True,
            "base_url": base_url,
            "health_url": health_url,
            "checked_at": checked_at,
            "status_code": response.status_code,
            "payload": payload,
            "error": None,
        }
    except Exception as exc:
        return {
            "connected": False,
            "base_url": base_url,
            "health_url": health_url,
            "checked_at": checked_at,
            "status_code": None,
            "payload": None,
            "error": str(exc),
        }


@router.get("")
async def get_pipeline():
    """Frontend-friendly pipeline payload for TanStack Query hooks."""
    status = await get_pipeline_status()
    events = await _get_pipeline_events()
    return {
        "health": status["health"],
        "events": events["items"],
        "kafka": status["kafka"],
        "airflow": status.get("airflow"),
    }


@router.get("/status")
async def get_pipeline_status():
    """
    Return real-time pipeline health status.
    Each component reports its last sync time and health.
    """
    if settings.use_mock_data:
        airflow = await _probe_airflow_connection()
        return {
            "health": PIPELINE_HEALTH,
            "components": PIPELINE_HEALTH,
            "total_events_today": len(PIPELINE_EVENTS),
            "kafka": kafka_health_payload(settings.kafka_bootstrap_servers),
            "airflow": airflow,
        }

    assert supabase is not None
    # Get most recent pipeline events per type
    result = (
        supabase.table("pipeline_events")
        .select("event_type, status, created_at, completed_at")
        .order("created_at", desc=True)
        .limit(50)
        .execute()
    )
    events = result.data or []

    # Summarize by event type
    summary: dict = {}
    for event in events:
        etype = event["event_type"]
        if etype not in summary:
            summary[etype] = {
                "event_type": etype,
                "last_run": event["created_at"],
                "status": event["status"],
            }

    kafka = _probe_kafka_connection()
    airflow = await _probe_airflow_connection()

    return {
        "health": list(summary.values()),
        "components": list(summary.values()),
        "total_events_today": len(events),
        "kafka": kafka,
        "airflow": airflow,
    }


@router.get("/events")
async def get_pipeline_events(
    event_type: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
):
    """Paginated pipeline event log."""
    return await _get_pipeline_events(
        event_type=event_type,
        status=status,
        page=page,
        page_size=page_size,
    )


async def _get_pipeline_events(
    event_type: Optional[str] = None,
    status: Optional[str] = None,
    page: int = 1,
    page_size: int = 50,
):
    """Internal helper used by both /pipeline and /pipeline/events."""
    if settings.use_mock_data:
        items = PIPELINE_EVENTS
        if event_type:
            items = [event for event in items if event["type"] == event_type]
        if status:
            items = [event for event in items if event["status"] == status]
        return {"items": items, "total": len(items), "page": page, "page_size": page_size}

    assert supabase is not None
    offset = (page - 1) * page_size
    query = (
        supabase.table("pipeline_events")
        .select("*", count="exact")
        .order("created_at", desc=True)
        .range(offset, offset + page_size - 1)
    )
    if event_type:
        query = query.eq("event_type", event_type)
    if status:
        query = query.eq("status", status)

    result = query.execute()
    return {
        "items": result.data,
        "total": result.count or 0,
        "page": page,
        "page_size": page_size,
    }


@router.post("/trigger-sync")
async def trigger_sync(background_tasks: BackgroundTasks):
    """
    Manually trigger an engagement data sync for all connected accounts.
    Produces a Kafka event and queues a Celery task.
    """
    event = {
        "event_type": "manual_sync",
        "triggered_by": "user",
    }

    if settings.use_mock_data:
        return {"success": True, "message": "Mock sync triggered", "event": event}

    from app.services.kafka_service import KafkaService
    kafka = KafkaService()
    background_tasks.add_task(kafka.produce_event, "campaign.events", event)

    # Log the trigger event
    assert supabase is not None
    supabase.table("pipeline_events").insert({
        "event_type": "manual_sync",
        "status": "pending",
        "payload": event,
    }).execute()

    return {"success": True, "message": "Sync triggered"}
