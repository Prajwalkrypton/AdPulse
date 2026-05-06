from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.services.clerk_auth import get_current_user
from app.services.gemini_service import GeminiService

router = APIRouter(prefix="/images", tags=["Images"])


class ImageGenRequest(BaseModel):
    prompt: str
    style: Optional[str] = "product_showcase"


@router.post("/generate", dependencies=[Depends(get_current_user)])
async def generate_image(req: ImageGenRequest):
    """Generate an image via Gemini (placeholder if not available)."""
    try:
        svc = GeminiService()
        url = await svc.generate_ad_image(
            product_title=req.prompt,
            description=req.prompt,
            style=req.style or "product_showcase",
        )
        if url:
            return {"url": url}
        # Fallback placeholder image
        return {
            "url": "https://placehold.co/800x450/png/0a0a0f/10b981.png?text=AdPulse+Image"
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
