"""Pipeline status and event log endpoints."""
from datetime import datetime, timezone, timedelta
import json
import socket
import uuid
import httpx
from fastapi import APIRouter, BackgroundTasks, Query
from typing import Optional
from app.db.supabase_client import supabase
from app.db.redis_client import redis_client
from app.config import settings
from app.mock_data import PIPELINE_HEALTH, PIPELINE_EVENTS, kafka_health_payload

JOURNEY_CACHE_TTL = 30    # seconds — journey events refresh fast
STATUS_CACHE_TTL  = 20    # seconds — pipeline status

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

    kafka = _probe_kafka_connection()
    airflow = await _probe_airflow_connection()

    if supabase is None:
        return {"health": PIPELINE_HEALTH, "components": PIPELINE_HEALTH,
                "total_events_today": 0, "kafka": kafka, "airflow": airflow}

    try:
        result = (
            supabase.table("pipeline_events")
            .select("event_type, status, created_at, completed_at")
            .order("created_at", desc=True)
            .limit(50)
            .execute()
        )
        events = result.data or []
    except Exception:
        events = []

    summary: dict = {}
    for event in events:
        etype = event.get("event_type", "unknown")
        if etype not in summary:
            summary[etype] = {
                "event_type": etype,
                "last_run": event.get("created_at"),
                "status": event.get("status"),
            }

    return {
        "health": list(summary.values()) or PIPELINE_HEALTH,
        "components": list(summary.values()) or PIPELINE_HEALTH,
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

    if supabase is None:
        return {"items": PIPELINE_EVENTS, "total": len(PIPELINE_EVENTS), "page": page, "page_size": page_size}

    try:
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
            "items": result.data or [],
            "total": result.count or 0,
            "page": page,
            "page_size": page_size,
        }
    except Exception:
        return {"items": PIPELINE_EVENTS, "total": len(PIPELINE_EVENTS), "page": page, "page_size": page_size}


def _lane_for_type(event_type: str) -> str:
    t = (event_type or "").lower()
    if any(k in t for k in ("ingest", "upload", "document", "embed", "chunk", "boilerplate", "template")):
        return "knowledge"
    if any(k in t for k in ("campaign", "workflow", "plan")):
        return "campaign"
    if any(k in t for k in ("ad", "generat", "image", "creative", "canvas")):
        return "generation"
    if any(k in t for k in ("tweet", "twitter", "publish", "social", "post")):
        return "social"
    return "knowledge"


def _page_for_type(event_type: str) -> str:
    t = (event_type or "").lower()
    if any(k in t for k in ("tweet", "twitter", "social", "publish")):
        return "/dashboard/twitter_analytics"
    if any(k in t for k in ("campaign",)):
        return "/dashboard/campaigns"
    if any(k in t for k in ("ad", "generat", "image", "creative")):
        return "/dashboard/ads"
    if any(k in t for k in ("boilerplate", "template")):
        return "/dashboard/boilerplates"
    return "/dashboard/ingestion"


_MOCK_JOURNEY = [
    {
        "id": "j1", "event_type": "document_uploaded",
        "label": "brand_guide.pdf ingested",
        "lane": "knowledge", "status": "done", "page": "/dashboard/ingestion",
        "created_at": (datetime.now(timezone.utc) - timedelta(hours=3, minutes=20)).isoformat(),
        "source": "ingestion",
    },
    {
        "id": "j2", "event_type": "embedding_complete",
        "label": "128 chunks embedded → vector store",
        "lane": "knowledge", "status": "done", "page": "/dashboard/ingestion",
        "created_at": (datetime.now(timezone.utc) - timedelta(hours=3, minutes=5)).isoformat(),
        "source": "kafka",
    },
    {
        "id": "j3", "event_type": "boilerplate_generated",
        "label": "E-commerce · Skincare templates",
        "lane": "knowledge", "status": "done", "page": "/dashboard/boilerplates",
        "created_at": (datetime.now(timezone.utc) - timedelta(hours=2, minutes=40)).isoformat(),
        "source": "api",
    },
    {
        "id": "j4", "event_type": "campaign_created",
        "label": "Summer Glow Campaign",
        "lane": "campaign", "status": "done", "page": "/dashboard/campaigns",
        "created_at": (datetime.now(timezone.utc) - timedelta(hours=2, minutes=10)).isoformat(),
        "source": "api",
        "parent_ids": ["j3"],
    },
    {
        "id": "j5", "event_type": "ad_generated",
        "label": "Instagram variant × 3",
        "lane": "generation", "status": "done", "page": "/dashboard/ads",
        "created_at": (datetime.now(timezone.utc) - timedelta(hours=1, minutes=45)).isoformat(),
        "source": "kafka",
        "parent_ids": ["j4"],
    },
    {
        "id": "j6", "event_type": "image_generated",
        "label": "AI creative: Aurora Serum ad",
        "lane": "generation", "status": "done", "page": "/dashboard/gallery",
        "created_at": (datetime.now(timezone.utc) - timedelta(hours=1, minutes=20)).isoformat(),
        "source": "airflow",
        "parent_ids": ["j5"],
    },
    {
        "id": "j7", "event_type": "twitter_analysis",
        "label": "Twitter analytics fetched",
        "lane": "social", "status": "done", "page": "/dashboard/twitter_analytics",
        "created_at": (datetime.now(timezone.utc) - timedelta(minutes=50)).isoformat(),
        "source": "api",
    },
    {
        "id": "j8", "event_type": "caption_generated",
        "label": "AI caption for @pvjambur",
        "lane": "social", "status": "done", "page": "/dashboard/twitter_analytics",
        "created_at": (datetime.now(timezone.utc) - timedelta(minutes=35)).isoformat(),
        "source": "api",
        "parent_ids": ["j6", "j7"],
    },
    {
        "id": "j9", "event_type": "tweet_published",
        "label": "Tweet posted to X/Twitter",
        "lane": "social", "status": "done", "page": "/dashboard/twitter_analytics",
        "created_at": (datetime.now(timezone.utc) - timedelta(minutes=20)).isoformat(),
        "source": "api",
        "parent_ids": ["j8"],
    },
    {
        "id": "j10", "event_type": "campaign_updated",
        "label": "Campaign status → Active",
        "lane": "campaign", "status": "active", "page": "/dashboard/campaigns",
        "created_at": (datetime.now(timezone.utc) - timedelta(minutes=8)).isoformat(),
        "source": "kafka",
        "parent_ids": ["j5"],
    },
]


@router.get("/journey")
async def get_journey_events():
    """
    Aggregated user journey events for the graph console.
    Sources: pipeline_events (Supabase), campaigns, ingested_documents, Airflow DAG runs.
    Redis-cached for JOURNEY_CACHE_TTL seconds.
    """
    if settings.use_mock_data or not supabase:
        kafka = _probe_kafka_connection()
        airflow = await _probe_airflow_connection()
        return {
            "events": _MOCK_JOURNEY,
            "kafka": kafka,
            "airflow": airflow,
            "total": len(_MOCK_JOURNEY),
        }

    # Try Redis cache first (events only — infra status always live)
    cache_key = "pipeline:journey:events"
    cached_events: list[dict] | None = None
    cached_raw = await redis_client.get(cache_key)
    if cached_raw:
        try:
            cached_events = json.loads(cached_raw)
        except Exception:
            cached_events = None

    if cached_events is not None:
        kafka = _probe_kafka_connection()
        airflow = await _probe_airflow_connection()
        return {"events": cached_events, "kafka": kafka, "airflow": airflow, "total": len(cached_events)}

    events: list[dict] = []

    # 1. Pipeline events table
    try:
        r = supabase.table("pipeline_events").select("*").order("created_at", desc=False).limit(60).execute()
        for e in (r.data or []):
            events.append({
                "id": str(e.get("id", uuid.uuid4())),
                "event_type": e.get("event_type", "unknown"),
                "label": e.get("event_type", "").replace("_", " ").title(),
                "lane": _lane_for_type(e.get("event_type", "")),
                "status": e.get("status", "done"),
                "page": _page_for_type(e.get("event_type", "")),
                "created_at": e.get("created_at"),
                "source": "pipeline",
            })
    except Exception:
        pass

    # 2. Ingested documents
    try:
        r = supabase.table("ingested_documents").select("id,filename,status,created_at").order("created_at", desc=False).limit(20).execute()
        for e in (r.data or []):
            events.append({
                "id": f"doc-{e['id']}",
                "event_type": "document_uploaded",
                "label": e.get("filename", "Document uploaded"),
                "lane": "knowledge",
                "status": "done" if e.get("status") == "done" else e.get("status", "processing"),
                "page": "/dashboard/ingestion",
                "created_at": e.get("created_at"),
                "source": "ingestion",
            })
    except Exception:
        pass

    # 3. Campaigns
    try:
        r = supabase.table("campaigns").select("id,name,status,created_at").order("created_at", desc=False).limit(20).execute()
        for e in (r.data or []):
            events.append({
                "id": f"camp-{e['id']}",
                "event_type": "campaign_created",
                "label": e.get("name", "Campaign"),
                "lane": "campaign",
                "status": "done",
                "page": "/dashboard/campaigns",
                "created_at": e.get("created_at"),
                "source": "api",
            })
    except Exception:
        pass

    # 4. Gallery/ads
    try:
        r = supabase.table("gallery_items").select("id,headline,created_at").order("created_at", desc=False).limit(20).execute()
        for e in (r.data or []):
            events.append({
                "id": f"ad-{e['id']}",
                "event_type": "ad_generated",
                "label": e.get("headline", "Ad generated"),
                "lane": "generation",
                "status": "done",
                "page": "/dashboard/gallery",
                "created_at": e.get("created_at"),
                "source": "generation",
            })
    except Exception:
        pass

    # 5. Airflow DAG runs
    try:
        airflow_base = settings.airflow_base_url.rstrip("/")
        async with httpx.AsyncClient(timeout=3) as client:
            r = await client.get(
                f"{airflow_base}/api/v1/dags/~/dagRuns",
                params={"limit": 20, "order_by": "execution_date"},
                auth=("airflow", "airflow"),  # default Airflow dev creds
            )
            if r.status_code == 200:
                for run in r.json().get("dag_runs", []):
                    events.append({
                        "id": f"af-{run.get('dag_run_id', uuid.uuid4())}",
                        "event_type": f"airflow_{run.get('dag_id', 'dag')}",
                        "label": f"Airflow: {run.get('dag_id', 'DAG run')}",
                        "lane": "knowledge",
                        "status": "done" if run.get("state") == "success" else run.get("state", "running"),
                        "page": "/dashboard/pipeline",
                        "created_at": run.get("execution_date"),
                        "source": "airflow",
                    })
    except Exception:
        pass

    # Sort by timestamp
    events.sort(key=lambda e: e.get("created_at") or "")  # type: ignore[union-attr]

    final_events = events or _MOCK_JOURNEY
    # Cache events (not infra status — that stays live)
    await redis_client.set(cache_key, json.dumps(final_events, default=str), ttl=JOURNEY_CACHE_TTL)

    kafka = _probe_kafka_connection()
    airflow = await _probe_airflow_connection()

    return {
        "events": final_events,
        "kafka": kafka,
        "airflow": airflow,
        "total": len(final_events),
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
