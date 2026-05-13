"""
Knowledge Ingestion Service — Phase 1

Processing pipeline per uploaded file:
  1. Extract text (PDF → pypdf, Image → Gemini Vision, DOCX → python-docx, TXT → direct)
  2. Chunk — sliding window 512 tokens (~2000 chars), 64-token (256-char) overlap
  3. Embed — text-embedding-004 via Google GenAI SDK (768-dim)
  4. Store — Supabase tables: ingested_documents + knowledge_chunks (pgvector)
"""

from __future__ import annotations

import io
import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Optional

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────────────────
# URL / Website crawling
# ─────────────────────────────────────────────────────────────────────────────


def _extract_url(url: str) -> list[dict]:
    """
    Crawl a URL and extract visible text content.
    Returns list of {page, text} dicts (same shape as _extract_pdf).
    """
    try:
        import httpx
        from bs4 import BeautifulSoup  # type: ignore[import-not-found]

        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            )
        }
        response = httpx.get(url, headers=headers, timeout=15, follow_redirects=True)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "lxml")

        # Remove script/style noise
        for tag in soup(["script", "style", "nav", "footer", "header", "aside"]):
            tag.decompose()

        # Extract text by section (h1-h3 boundaries)
        pages = []
        current_section = []
        page_num = 1

        for elem in soup.body.descendants if soup.body else []:
            if not hasattr(elem, "get_text"):
                continue
            tag_name = getattr(elem, "name", "")
            if tag_name in ("h1", "h2", "h3"):
                if current_section:
                    text = " ".join(current_section).strip()
                    if len(text) > 50:
                        pages.append({"page": page_num, "text": text})
                        page_num += 1
                    current_section = []
                current_section.append(elem.get_text(strip=True))
            elif tag_name in ("p", "li", "td", "span", "div"):
                t = elem.get_text(strip=True)
                if t and len(t) > 20:
                    current_section.append(t)

        # Flush remaining
        if current_section:
            text = " ".join(current_section).strip()
            if len(text) > 50:
                pages.append({"page": page_num, "text": text})

        # If sectioning found nothing, fall back to full-page text
        if not pages:
            full_text = soup.get_text(separator=" ", strip=True)
            if full_text:
                for i in range(0, len(full_text), 3000):
                    chunk = full_text[i:i + 3000].strip()
                    if chunk:
                        pages.append({"page": i // 3000 + 1, "text": chunk})

        return pages
    except Exception as exc:
        logger.error("URL extraction failed for %s: %s", url, exc)
        return []

# ─────────────────────────────────────────────────────────────────────────────
# Text extraction helpers
# ─────────────────────────────────────────────────────────────────────────────


def _extract_pdf(file_bytes: bytes) -> list[dict]:
    """Extract text from PDF; returns list of {page, text} dicts."""
    try:
        from pypdf import PdfReader  # type: ignore[import-not-found]

        reader = PdfReader(io.BytesIO(file_bytes))
        pages = []
        for i, page in enumerate(reader.pages):
            text = page.extract_text() or ""
            text = text.strip()
            if text:
                pages.append({"page": i + 1, "text": text})
        return pages
    except Exception as exc:
        logger.error("PDF extraction failed: %s", exc)
        return []


def _extract_docx(file_bytes: bytes) -> list[dict]:
    """Extract text from DOCX; returns list of {page, text} dicts (one per paragraph group)."""
    try:
        from docx import Document  # type: ignore[import-not-found]

        doc = Document(io.BytesIO(file_bytes))
        paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        # Group every 20 paragraphs into a "page"
        pages = []
        chunk_size = 20
        for i in range(0, len(paragraphs), chunk_size):
            group = paragraphs[i : i + chunk_size]
            pages.append({"page": i // chunk_size + 1, "text": "\n".join(group)})
        return pages
    except Exception as exc:
        logger.error("DOCX extraction failed: %s", exc)
        return []


def _extract_image_via_gemini(file_bytes: bytes, filename: str, api_key: str) -> list[dict]:
    """Use Gemini Vision to extract text + description from an image."""
    try:
        import base64
        from google import genai as google_genai  # type: ignore[import-not-found]
        from google.genai import types as genai_types  # type: ignore[import-not-found]

        client = google_genai.Client(api_key=api_key)

        # Detect MIME type
        lower = filename.lower()
        if lower.endswith(".png"):
            mime = "image/png"
        elif lower.endswith(".webp"):
            mime = "image/webp"
        elif lower.endswith(".gif"):
            mime = "image/gif"
        else:
            mime = "image/jpeg"

        b64 = base64.b64encode(file_bytes).decode()
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=[
                genai_types.Part.from_bytes(data=file_bytes, mime_type=mime),
                (
                    "You are a brand analysis assistant. Extract and describe:\n"
                    "1. All visible text (exact)\n"
                    "2. Product names, features, pricing\n"
                    "3. Brand colours, style, and tone\n"
                    "4. Key marketing messages and USPs\n"
                    "Return as structured plain text."
                ),
            ],
        )
        extracted = response.text.strip() if response.text else ""
        if extracted:
            return [{"page": 1, "text": extracted}]
        return []
    except Exception as exc:
        logger.error("Gemini Vision extraction failed: %s", exc)
        return []


def _extract_text_plain(file_bytes: bytes) -> list[dict]:
    """Decode plain text file."""
    try:
        text = file_bytes.decode("utf-8", errors="replace").strip()
        if not text:
            return []
        # Split into ~3000 char pages
        chunks = []
        for i in range(0, len(text), 3000):
            part = text[i : i + 3000].strip()
            if part:
                chunks.append({"page": i // 3000 + 1, "text": part})
        return chunks
    except Exception as exc:
        logger.error("Plain text extraction failed: %s", exc)
        return []


# ─────────────────────────────────────────────────────────────────────────────
# Chunking
# ─────────────────────────────────────────────────────────────────────────────

_CHUNK_SIZE = 2000   # ~512 tokens
_OVERLAP = 256       # ~64 tokens


def _sliding_window_chunks(text: str) -> list[str]:
    """Split text into overlapping chunks."""
    chunks = []
    start = 0
    length = len(text)
    while start < length:
        end = min(start + _CHUNK_SIZE, length)
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end == length:
            break
        start = end - _OVERLAP
    return chunks


# ─────────────────────────────────────────────────────────────────────────────
# Embedding
# ─────────────────────────────────────────────────────────────────────────────


def _embed_texts(texts: list[str], api_key: str) -> list[list[float]]:
    """Embed a list of texts using Google text-embedding-004 (768-dim)."""
    from google import genai as google_genai  # type: ignore[import-not-found]
    from google.genai import types as genai_types  # type: ignore[import-not-found]

    client = google_genai.Client(api_key=api_key)
    embeddings = []
    # Batch in groups of 20 to stay under API limits
    for i in range(0, len(texts), 20):
        batch = texts[i : i + 20]
        try:
            result = client.models.embed_content(
                model="text-embedding-004",
                contents=batch,
            )
            for emb in result.embeddings:
                embeddings.append(emb.values)
        except Exception as exc:
            logger.error("Embedding batch %d failed: %s", i, exc)
            # Return zero vectors on failure — still storable
            for _ in batch:
                embeddings.append([0.0] * 768)
    return embeddings


# ─────────────────────────────────────────────────────────────────────────────
# Entity extraction (lightweight; uses Gemini to extract key entities)
# ─────────────────────────────────────────────────────────────────────────────


def _extract_entities(combined_text: str, api_key: str) -> dict:
    """Use Gemini to extract key brand/product entities from the combined document text."""
    try:
        from google import genai as google_genai  # type: ignore[import-not-found]

        client = google_genai.Client(api_key=api_key)
        snippet = combined_text[:8000]  # keep prompt small
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=(
                "Extract key marketing entities from this document. "
                "Return ONLY valid JSON, no markdown:\n"
                '{"product_names": [], "features": [], "pricing": "", '
                '"taglines": [], "brand_voice_keywords": [], "target_audience": "", '
                '"unique_selling_points": [], "competitor_mentions": []}\n\n'
                f"Document:\n{snippet}"
            ),
        )
        raw = response.text.strip().strip("`").strip()
        # Strip ```json fences
        if raw.startswith("json"):
            raw = raw[4:].strip()
        return json.loads(raw)
    except Exception as exc:
        logger.warning("Entity extraction failed: %s", exc)
        return {}


# ─────────────────────────────────────────────────────────────────────────────
# Main ingestion pipeline
# ─────────────────────────────────────────────────────────────────────────────


async def ingest_document(
    *,
    file_bytes: bytes,
    filename: str,
    doc_type: str,
    store_id: str,
    product_id: Optional[str],
    doc_id: str,
    supabase,
    api_key: str,
    redis_client=None,
    source_url: Optional[str] = None,
) -> dict:
    """
    Full ingestion pipeline for a single file or URL.
    Returns summary dict with chunk_count, entities, status.
    """
    lower = filename.lower()
    pages: list[dict] = []

    # 1. Extract
    if source_url:
        pages = _extract_url(source_url)
    elif lower.endswith(".pdf"):
        pages = _extract_pdf(file_bytes)
    elif lower.endswith(".docx") or lower.endswith(".doc"):
        pages = _extract_docx(file_bytes)
    elif lower.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif")):
        pages = _extract_image_via_gemini(file_bytes, filename, api_key)
    else:
        # txt, md, csv, etc.
        pages = _extract_text_plain(file_bytes)

    if not pages:
        # Update doc status to failed
        try:
            supabase.table("ingested_documents").update(
                {"status": "failed", "chunk_count": 0}
            ).eq("id", doc_id).execute()
        except Exception:
            pass
        return {"status": "failed", "chunk_count": 0, "entities": {}}

    # 2. Chunk
    all_chunks: list[dict] = []
    combined_text_parts = []
    for page_data in pages:
        page_text = page_data["text"]
        page_num = page_data.get("page", 1)
        combined_text_parts.append(page_text)
        for chunk_text in _sliding_window_chunks(page_text):
            all_chunks.append(
                {
                    "text": chunk_text,
                    "metadata": {"page": page_num, "filename": filename},
                }
            )

    combined_text = "\n\n".join(combined_text_parts)

    # 3. Embed
    texts_to_embed = [c["text"] for c in all_chunks]
    embeddings = _embed_texts(texts_to_embed, api_key)

    # 4. Extract entities from combined text
    entities = _extract_entities(combined_text, api_key)

    # 5. Store chunks in knowledge_chunks
    rows = []
    for chunk, embedding in zip(all_chunks, embeddings):
        rows.append(
            {
                "id": str(uuid.uuid4()),
                "store_id": store_id,
                "product_id": product_id,
                "doc_id": doc_id,
                "doc_type": doc_type,
                "chunk_text": chunk["text"],
                "embedding": embedding,
                "metadata": json.dumps(
                    {**chunk["metadata"], "entity_type": doc_type, "entities": entities}
                ),
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )

    # Insert in batches of 50
    chunk_count = 0
    for i in range(0, len(rows), 50):
        batch = rows[i : i + 50]
        try:
            supabase.table("knowledge_chunks").insert(batch).execute()
            chunk_count += len(batch)
        except Exception as exc:
            logger.error("Chunk insert batch %d failed: %s", i, exc)

    # 6. Update ingested_documents record
    try:
        supabase.table("ingested_documents").update(
            {
                "status": "done",
                "chunk_count": chunk_count,
                "entities_preview": json.dumps(entities),
            }
        ).eq("id", doc_id).execute()
    except Exception as exc:
        logger.warning("Failed to update ingested_documents: %s", exc)

    summary = (
        source_url
        or filename
        or f"{doc_type} document ({chunk_count} chunks)"
    )

    # 7. Write Redis manifest so future ingestion calls skip re-processing
    if redis_client is not None:
        try:
            from app.services.context_loader import register_ingest_manifest
            await register_ingest_manifest(
                source_id=doc_id,
                market_id=store_id,
                doc_type=doc_type,
                chunk_count=chunk_count,
                summary=summary,
                redis_client=redis_client,
            )
        except Exception as exc:
            logger.warning("Could not write ingest manifest to Redis: %s", exc)

    return {
        "status": "done",
        "chunk_count": chunk_count,
        "entities": entities,
    }


# ─────────────────────────────────────────────────────────────────────────────
# Vector search — used by Phase 2 recommender
# ─────────────────────────────────────────────────────────────────────────────


def search_knowledge_chunks(
    *,
    query: str,
    store_id: str,
    product_id: Optional[str] = None,
    doc_type: Optional[str] = None,
    top_k: int = 8,
    supabase,
    api_key: str,
) -> list[dict]:
    """
    Embed the query and perform pgvector similarity search on knowledge_chunks.
    Returns top-k chunk dicts sorted by cosine similarity.
    """
    try:
        embeddings = _embed_texts([query], api_key)
        query_embedding = embeddings[0]

        # Use Supabase RPC for vector similarity search
        params: dict = {
            "query_embedding": query_embedding,
            "store_id_filter": store_id,
            "match_count": top_k,
        }
        if product_id:
            params["product_id_filter"] = product_id
        if doc_type:
            params["doc_type_filter"] = doc_type

        result = supabase.rpc("match_knowledge_chunks", params).execute()
        return result.data or []
    except Exception as exc:
        logger.error("Knowledge chunk search failed: %s", exc)
        return []
