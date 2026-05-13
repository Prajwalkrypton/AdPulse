"""
Cache-Aware Context Loader

Builds a context manifest for a session without passing raw chunks to every call.
- On session init: fetch Redis ingest manifests for the market
- Build manifest: list of {source_id, type, chunk_count, summary} — NO raw chunks
- When a step needs content: vector search returns top-k relevant chunks only

Redis TTL strategy:
  ingest manifest:  7 days (604800s)
  template cache:   1 hour  (3600s)
  session state:    24 hours (86400s)
  gallery items:    24 hours (86400s)
"""

from __future__ import annotations

import json
import logging
from typing import Optional

logger = logging.getLogger(__name__)

INGEST_MANIFEST_TTL = 604_800    # 7 days
SESSION_CACHE_TTL   = 86_400     # 24 hours
GALLERY_CACHE_TTL   = 86_400     # 24 hours


async def build_session_context_manifest(
    *,
    market_id: str,
    redis_client,
    supabase=None,
) -> dict:
    """
    Return a manifest of all ingested sources for a market.
    Reads from Redis first; falls back to Supabase if needed.
    Never returns raw chunks — only {source_id, type, chunk_count, summary}.
    """
    index_key = f"ingest:{market_id}:index"
    manifest_items = []

    # ── 1. Load source index from Redis ───────────────────────────────────────
    source_ids: list[str] = []
    try:
        index_raw = await redis_client.get(index_key)
        if index_raw:
            source_ids = json.loads(index_raw)
    except Exception as exc:
        logger.warning("Could not read ingest index from Redis: %s", exc)

    # ── 2. Load each source manifest ──────────────────────────────────────────
    for source_id in source_ids:
        manifest_key = f"ingest:{source_id}"
        try:
            raw = await redis_client.get(manifest_key)
            if raw:
                item = json.loads(raw)
                manifest_items.append({
                    "source_id": source_id,
                    "type":        item.get("type", "unknown"),
                    "chunk_count": item.get("chunk_count", 0),
                    "summary":     item.get("summary", ""),
                    "processed_at": item.get("processed_at", ""),
                    "status":      item.get("status", "complete"),
                })
        except Exception as exc:
            logger.warning("Could not load manifest for source %s: %s", source_id, exc)

    # ── 3. Fallback: query Supabase for documents in this market ──────────────
    if not manifest_items and supabase is not None:
        try:
            result = (
                supabase.table("ingested_documents")
                .select("id, doc_type, chunk_count, filename, status, created_at")
                .eq("store_id", market_id)
                .eq("status", "done")
                .order("created_at", desc=True)
                .limit(50)
                .execute()
            )
            for row in (result.data or []):
                manifest_items.append({
                    "source_id":    row["id"],
                    "type":         row.get("doc_type", "unknown"),
                    "chunk_count":  row.get("chunk_count", 0),
                    "summary":      row.get("filename", ""),
                    "processed_at": row.get("created_at", ""),
                    "status":       row.get("status", "done"),
                })
        except Exception as exc:
            logger.warning("Supabase fallback for context manifest failed: %s", exc)

    return {
        "market_id":     market_id,
        "source_count":  len(manifest_items),
        "total_chunks":  sum(x["chunk_count"] for x in manifest_items),
        "sources":       manifest_items,
    }


async def retrieve_relevant_chunks(
    *,
    query: str,
    market_id: str,
    top_k: int = 10,
    supabase=None,
    api_key: str = "",
) -> list[dict]:
    """
    Vector-search top-k chunks for a query, strictly within market_id.
    Returns chunk dicts with {chunk_text, metadata, similarity}.
    """
    if not supabase or not api_key:
        return []
    try:
        from app.services.ingestion_service import _embed_texts
        embeddings = _embed_texts([query], api_key)
        if not embeddings or not embeddings[0]:
            return []
        result = supabase.rpc(
            "match_knowledge_chunks",
            {
                "query_embedding": embeddings[0],
                "store_id_filter": market_id,
                "match_count": top_k,
            },
        ).execute()
        return result.data or []
    except Exception as exc:
        logger.error("Chunk retrieval failed: %s", exc)
        return []


async def register_ingest_manifest(
    *,
    source_id: str,
    market_id: str,
    doc_type: str,
    chunk_count: int,
    summary: str,
    redis_client,
) -> None:
    """
    Write ingest manifest to Redis and add source_id to market index.
    Called after a successful ingestion.
    """
    import time
    manifest_key = f"ingest:{source_id}"
    index_key    = f"ingest:{market_id}:index"

    manifest = {
        "type":         doc_type,
        "chunk_count":  chunk_count,
        "summary":      summary,
        "status":       "complete",
        "processed_at": str(int(time.time())),
    }

    try:
        await redis_client.set(manifest_key, json.dumps(manifest), ttl=INGEST_MANIFEST_TTL)
    except Exception as exc:
        logger.warning("Could not write ingest manifest: %s", exc)
        return

    # Append source_id to market's source index
    try:
        existing_raw = await redis_client.get(index_key)
        existing: list[str] = json.loads(existing_raw) if existing_raw else []
        if source_id not in existing:
            existing.append(source_id)
        await redis_client.set(index_key, json.dumps(existing), ttl=INGEST_MANIFEST_TTL)
    except Exception as exc:
        logger.warning("Could not update ingest index: %s", exc)


async def is_already_ingested(
    *,
    source_id: str,
    redis_client,
) -> bool:
    """
    Return True if `ingest:{source_id}` exists in Redis with status=complete.
    Used as cache-check-first guard in the ingestion router.
    """
    try:
        raw = await redis_client.get(f"ingest:{source_id}")
        if not raw:
            return False
        manifest = json.loads(raw)
        return manifest.get("status") == "complete"
    except Exception:
        return False
