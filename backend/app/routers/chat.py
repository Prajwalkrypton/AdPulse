from fastapi import APIRouter, Depends, HTTPException
from typing import List
from app.services.groq_service import GroqService
from app.services.clerk_auth import get_current_user
from app.config import settings

router = APIRouter(prefix="/chat", tags=["Chat"])


@router.post("/", dependencies=[Depends(get_current_user)])
async def chat(messages: List[dict]):
    """Proxy chat messages to the Groq LLM and return a text reply."""
    try:
        svc = GroqService()
        reply = svc.chat_response(messages)
        return {"reply": reply}
    except Exception as exc:
        # In mock/dev mode return a helpful canned reply instead of 500
        if settings.use_mock_data:
            return {"reply": "Hi — this is a local AdPulse demo chatbot. Groq is not configured in this environment."}
        raise HTTPException(status_code=500, detail=str(exc))
