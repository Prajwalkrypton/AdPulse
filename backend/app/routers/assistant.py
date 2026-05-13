from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.services.assistant_service import assistant_service

router = APIRouter(prefix="/assistant", tags=["AI Assistant"])

class StrategyRequest(BaseModel):
    product_name: str
    category: str
    niche: str = ""

class VoiceRequest(BaseModel):
    raw_voice: str

@router.post("/suggest-strategy")
async def suggest_strategy(payload: StrategyRequest):
    result = await assistant_service.suggest_campaign_strategy(
        payload.product_name, 
        payload.category, 
        payload.niche
    )
    if not result:
        raise HTTPException(status_code=500, detail="Failed to generate suggestion")
    return result

@router.post("/refine-voice")
async def refine_voice(payload: VoiceRequest):
    result = await assistant_service.refine_brand_voice(payload.raw_voice)
    return {"refined_voice": result}
