import asyncio
from fastapi import APIRouter, Depends, HTTPException
from typing import List
from app.services.groq_service import GroqService
from app.services.clerk_auth import get_current_user
from app.config import settings

router = APIRouter(prefix="/chat", tags=["Chat"])

_SYSTEM_PROMPT = """You are AdPulse AI, an expert marketing automation assistant.

Help users with campaigns, ad copy, analytics, targeting, and growth strategy. Be concise and actionable.

When relevant, include markdown links so the user can navigate directly:
- [Dashboard](/dashboard) — KPIs & overview
- [Campaigns](/dashboard/campaigns) — create & manage campaigns
- [Ads](/dashboard/ads) — generate AI ad creatives
- [Gallery](/dashboard/gallery) — view & edit generated ads
- [Analytics](/dashboard/analytics) — performance & CTR metrics
- [Boilerplates](/dashboard/boilerplates) — winning ad templates + web intelligence
- [Products](/dashboard/products) — product catalog
- [CRM](/dashboard/crm) — leads & customer contacts
- [Canvas](/dashboard/canvas) — visual ad editor
- [Billing](/dashboard/billing) — subscription & plans

Always reference the most relevant page(s) in your response."""


@router.post("/", dependencies=[Depends(get_current_user)])
async def chat(messages: List[dict]):
    """Chat with AdPulse AI — enriched with RAG context and page links."""
    full_messages = [{"role": "system", "content": _SYSTEM_PROMPT}] + list(messages)

    # RAG: enrich with relevant knowledge chunks
    last_user = next((m["content"] for m in reversed(messages) if m.get("role") == "user"), "")
    if last_user:
        try:
            from app.services.context_loader import retrieve_relevant_chunks
            from app.db.supabase_client import get_supabase
            sb = get_supabase()
            if sb:
                chunks = await retrieve_relevant_chunks(
                    last_user,
                    "00000000-0000-0000-0000-000000000000",
                    4,
                    sb,
                    settings.gemini_api_key,
                )
                if chunks:
                    ctx = "\n".join(c.get("chunk_text", c.get("content", "")) for c in chunks)
                    full_messages.insert(1, {
                        "role": "system",
                        "content": f"Relevant brand knowledge:\n{ctx[:1200]}",
                    })
        except Exception:
            pass

    try:
        svc = GroqService()
        reply = await asyncio.to_thread(svc.chat_response, full_messages)
        return {"reply": reply}
    except Exception as exc:
        if settings.use_mock_data:
            return {"reply": "Hi — AdPulse demo mode. Go to [Campaigns](/dashboard/campaigns) to get started."}
        raise HTTPException(status_code=500, detail=str(exc))
