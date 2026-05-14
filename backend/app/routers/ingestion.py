"""
Knowledge Ingestion Router — Phase 1

POST /api/v1/ingestion/upload      — multipart file upload (async via BackgroundTasks)
POST /api/v1/ingestion/text        — raw text ingestion
GET  /api/v1/ingestion/status/{job_id}
GET  /api/v1/ingestion/documents   — list docs for a store/product
DELETE /api/v1/ingestion/document/{doc_id}
"""

from __future__ import annotations

import uuid
import asyncio
from datetime import datetime, timezone
from typing import Optional, List

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from app.config import settings
from app.db.redis_client import redis_client
from app.db.supabase_client import supabase
from app.services.clerk_auth import get_current_user

router = APIRouter(prefix="/ingestion", tags=["Knowledge Ingestion"])

# In-memory job status map (MVP; multi-worker would use Redis hash)
_JOB_STATUS: dict[str, dict] = {}

VALID_DOC_TYPES = {"brand_guide", "product_sheet", "competitor", "creative_brief"}
MAX_FILE_SIZE_MB = 20
MAX_FILE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024


# ─────────────────────────────────────────────────────────────────────────────
# Background task wrapper
# ─────────────────────────────────────────────────────────────────────────────


async def _run_ingestion(
    *,
    job_id: str,
    file_bytes: bytes,
    filename: str,
    doc_type: str,
    store_id: str,
    product_id: Optional[str],
    doc_id: str,
    source_url: Optional[str] = None,
):
    """Runs in background. Updates _JOB_STATUS when done."""
    _JOB_STATUS[job_id] = {"status": "processing", "doc_id": doc_id}
    try:
        result = await asyncio.to_thread(
            _ingest_sync,
            file_bytes=file_bytes,
            filename=filename,
            doc_type=doc_type,
            store_id=store_id,
            product_id=product_id,
            doc_id=doc_id,
            source_url=source_url,
        )
        status = result.get("status", "done")
        _JOB_STATUS[job_id] = {
            "status": status,
            "doc_id": doc_id,
            "chunk_count": result.get("chunk_count", 0),
            "entities": result.get("entities", {}),
        }
        # Publish ingestion lifecycle event to Kafka (non-blocking, best-effort)
        try:
            from app.services.kafka_producer import publish_event
            await publish_event(
                "ingestion.events",
                {
                    "event_type": "doc_indexed",
                    "doc_id": doc_id,
                    "job_id": job_id,
                    "status": status,
                    "chunk_count": result.get("chunk_count", 0),
                },
            )
        except Exception:
            pass
    except Exception as exc:
        _JOB_STATUS[job_id] = {"status": "failed", "doc_id": doc_id, "error": str(exc)}
        try:
            from app.services.kafka_producer import publish_event
            await publish_event(
                "ingestion.events",
                {"event_type": "doc_failed", "doc_id": doc_id, "job_id": job_id, "error": str(exc)},
            )
        except Exception:
            pass


def _ingest_sync(
    *,
    file_bytes: bytes,
    filename: str,
    doc_type: str,
    store_id: str,
    product_id,
    doc_id: str,
    source_url=None,
):
    """Synchronous wrapper to call the async ingest_document from a thread."""
    import asyncio as _asyncio
    from app.services.ingestion_service import ingest_document

    loop = _asyncio.new_event_loop()
    try:
        return loop.run_until_complete(
            ingest_document(
                file_bytes=file_bytes,
                filename=filename,
                doc_type=doc_type,
                store_id=store_id,
                product_id=product_id,
                doc_id=doc_id,
                source_url=source_url,
                supabase=supabase,
                api_key=settings.gemini_api_key,
                redis_client=redis_client,
            )
        )
    finally:
        loop.close()


# ─────────────────────────────────────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────────────────────────────────────


@router.post("/upload")
async def upload_documents(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    store_id: str = Form(...),
    doc_type: str = Form("product_sheet"),
    product_id: Optional[str] = Form(None),
    _user: str = Depends(get_current_user),
):
    """
    Accept one or more files (PDF, PNG, JPG, DOCX, TXT).
    Each file starts an async ingestion job. Returns job IDs immediately.
    """
    if doc_type not in VALID_DOC_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"doc_type must be one of: {', '.join(VALID_DOC_TYPES)}",
        )

    if not supabase and not settings.use_mock_data:
        raise HTTPException(status_code=503, detail="Database not configured")

    jobs = []
    for upload in files:
        file_bytes = await upload.read()
        if len(file_bytes) > MAX_FILE_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"{upload.filename}: file exceeds {MAX_FILE_SIZE_MB} MB limit",
            )

        doc_id = str(uuid.uuid4())
        job_id = str(uuid.uuid4())
        filename = upload.filename or "unnamed"

        # ── Cache-first: skip if already ingested ──────────────────────────
        if not settings.use_mock_data:
            try:
                from app.services.context_loader import is_already_ingested
                if await is_already_ingested(source_id=doc_id, redis_client=redis_client):
                    _JOB_STATUS[job_id] = {"status": "done", "doc_id": doc_id, "from_cache": True}
                    jobs.append({"job_id": job_id, "doc_id": doc_id, "filename": filename, "from_cache": True})
                    continue
            except Exception:
                pass

        # Insert pending record in ingested_documents
        if supabase:
            try:
                supabase.table("ingested_documents").insert(
                    {
                        "id": doc_id,
                        "store_id": store_id,
                        "product_id": product_id,
                        "filename": filename,
                        "doc_type": doc_type,
                        "status": "processing",
                        "chunk_count": 0,
                        "created_at": datetime.now(timezone.utc).isoformat(),
                    }
                ).execute()
            except Exception:
                pass  # Non-fatal
        elif settings.use_mock_data:
            _JOB_STATUS[job_id] = {
                "status": "done",
                "doc_id": doc_id,
                "chunk_count": 12,
                "entities": {
                    "product_names": ["Aurora Glow Serum"],
                    "features": ["Vitamin C", "Hyaluronic Acid"],
                    "taglines": ["Glow from within"],
                    "brand_voice_keywords": ["radiant", "premium", "clean"],
                    "target_audience": "Women 25-40 interested in skincare",
                    "unique_selling_points": ["Cruelty-free", "Vegan", "Dermatologist tested"],
                },
            }
            jobs.append({"job_id": job_id, "doc_id": doc_id, "filename": filename})
            continue

        _JOB_STATUS[job_id] = {"status": "queued", "doc_id": doc_id}

        background_tasks.add_task(
            _run_ingestion,
            job_id=job_id,
            file_bytes=file_bytes,
            filename=filename,
            doc_type=doc_type,
            store_id=store_id,
            product_id=product_id,
            doc_id=doc_id,
        )

        jobs.append({"job_id": job_id, "doc_id": doc_id, "filename": filename})

    return {"jobs": jobs}


class TextIngestionRequest(BaseModel):
    text: str
    doc_type: str = "product_sheet"
    store_id: str
    product_id: Optional[str] = None
    title: str = "Manual text"


@router.post("/text")
async def ingest_text(
    payload: TextIngestionRequest,
    background_tasks: BackgroundTasks,
    _user: str = Depends(get_current_user),
):
    """Ingest raw text as a document."""
    if payload.doc_type not in VALID_DOC_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"doc_type must be one of: {', '.join(VALID_DOC_TYPES)}",
        )

    doc_id = str(uuid.uuid4())
    job_id = str(uuid.uuid4())
    filename = f"{payload.title}.txt"

    if supabase:
        try:
            supabase.table("ingested_documents").insert(
                {
                    "id": doc_id,
                    "store_id": payload.store_id,
                    "product_id": payload.product_id,
                    "filename": filename,
                    "doc_type": payload.doc_type,
                    "status": "processing",
                    "chunk_count": 0,
                    "created_at": datetime.now(timezone.utc).isoformat(),
                }
            ).execute()
        except Exception:
            pass

    _JOB_STATUS[job_id] = {"status": "queued", "doc_id": doc_id}

    background_tasks.add_task(
        _run_ingestion,
        job_id=job_id,
        file_bytes=payload.text.encode("utf-8"),
        filename=filename,
        doc_type=payload.doc_type,
        store_id=payload.store_id,
        product_id=payload.product_id,
        doc_id=doc_id,
    )

    return {"job_id": job_id, "doc_id": doc_id}


@router.get("/status/{job_id}")
async def get_ingestion_status(
    job_id: str,
    _user: str = Depends(get_current_user),
):
    """Poll job status. Returns processing | done | failed + chunk_count + entities."""
    status = _JOB_STATUS.get(job_id)
    if status is None:
        raise HTTPException(status_code=404, detail="Job not found")
    return status


@router.get("/documents")
async def list_documents(
    store_id: str,
    product_id: Optional[str] = None,
    _user: str = Depends(get_current_user),
):
    """List all ingested documents for a store, optionally filtered by product."""
    if settings.use_mock_data or not supabase:
        return {
            "documents": [
                {
                    "id": "doc-001",
                    "filename": "aurora_brand_guide.pdf",
                    "doc_type": "brand_guide",
                    "status": "done",
                    "chunk_count": 24,
                    "product_id": None,
                    "created_at": "2026-05-09T10:00:00Z",
                    "entities_preview": json_entities_preview(),
                },
                {
                    "id": "doc-002",
                    "filename": "aurora_serum_product_sheet.pdf",
                    "doc_type": "product_sheet",
                    "status": "done",
                    "chunk_count": 12,
                    "product_id": "prod-001",
                    "created_at": "2026-05-09T11:00:00Z",
                    "entities_preview": json_entities_preview("serum"),
                },
            ]
        }

    try:
        query = (
            supabase.table("ingested_documents")
            .select("*")
            .eq("store_id", store_id)
            .order("created_at", desc=True)
        )
        if product_id:
            query = query.eq("product_id", product_id)
        result = query.execute()
        return {"documents": result.data or []}
    except Exception:
        # Table may not exist yet — return empty list instead of 500
        return {"documents": []}


@router.delete("/document/{doc_id}")
async def delete_document(
    doc_id: str,
    _user: str = Depends(get_current_user),
):
    """Delete a document and all its associated knowledge chunks."""
    if settings.use_mock_data or not supabase:
        return {"deleted": True, "doc_id": doc_id}

    # Delete chunks first
    try:
        supabase.table("knowledge_chunks").delete().eq("doc_id", doc_id).execute()
    except Exception:
        pass

    # Delete the document record
    try:
        supabase.table("ingested_documents").delete().eq("id", doc_id).execute()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Delete failed: {exc}")

    return {"deleted": True, "doc_id": doc_id}


# ─────────────────────────────────────────────────────────────────────────────
# Helper
# ─────────────────────────────────────────────────────────────────────────────


def json_entities_preview(product: str = "aurora") -> str:
    import json
    return json.dumps({
        "product_names": [f"Aurora {product.title()}"],
        "features": ["Vitamin C", "Hyaluronic Acid", "SPF 30"],
        "taglines": ["Glow from within", "Radiance redefined"],
        "brand_voice_keywords": ["premium", "clean", "radiant", "gentle"],
        "target_audience": "Women 25-40, skincare enthusiasts",
        "unique_selling_points": ["Cruelty-free", "Vegan", "Dermatologist tested"],
    })


# ─────────────────────────────────────────────────────────────────────────────
# URL / Website Ingestion
# ─────────────────────────────────────────────────────────────────────────────


class UrlIngestionRequest(BaseModel):
    url: str
    doc_type: str = "product_sheet"
    store_id: str
    product_id: Optional[str] = None
    title: Optional[str] = None


@router.post("/url")
async def ingest_url(
    payload: UrlIngestionRequest,
    background_tasks: BackgroundTasks,
    _user: str = Depends(get_current_user),
):
    """
    Crawl a website URL and ingest its text content.
    Checks Redis cache first — skips if already processed.
    """
    if payload.doc_type not in VALID_DOC_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"doc_type must be one of: {', '.join(VALID_DOC_TYPES)}",
        )

    doc_id  = str(uuid.uuid4())
    job_id  = str(uuid.uuid4())
    title   = payload.title or payload.url
    filename = f"{title[:80]}.html"

    if settings.use_mock_data:
        _JOB_STATUS[job_id] = {
            "status": "done",
            "doc_id": doc_id,
            "chunk_count": 8,
            "entities": {
                "product_names": ["Aurora Website"],
                "taglines": ["Extracted from website"],
            },
        }
        return {"job_id": job_id, "doc_id": doc_id, "url": payload.url}

    # Cache-first check
    try:
        from app.services.context_loader import is_already_ingested
        if await is_already_ingested(source_id=doc_id, redis_client=redis_client):
            _JOB_STATUS[job_id] = {"status": "done", "doc_id": doc_id, "from_cache": True}
            return {"job_id": job_id, "doc_id": doc_id, "url": payload.url, "from_cache": True}
    except Exception:
        pass

    if supabase:
        try:
            supabase.table("ingested_documents").insert({
                "id":         doc_id,
                "store_id":   payload.store_id,
                "product_id": payload.product_id,
                "filename":   filename,
                "doc_type":   payload.doc_type,
                "status":     "processing",
                "chunk_count": 0,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }).execute()
        except Exception:
            pass

    _JOB_STATUS[job_id] = {"status": "queued", "doc_id": doc_id}

    background_tasks.add_task(
        _run_ingestion,
        job_id=job_id,
        file_bytes=b"",
        filename=filename,
        doc_type=payload.doc_type,
        store_id=payload.store_id,
        product_id=payload.product_id,
        doc_id=doc_id,
        source_url=payload.url,
    )

    return {"job_id": job_id, "doc_id": doc_id, "url": payload.url}
