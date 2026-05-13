from fastapi import APIRouter, HTTPException, Query
from typing import List, Dict, Any
from app.services.boilerplate_service import boilerplate_service

router = APIRouter(prefix="/boilerplates", tags=["Boilerplates"])

@router.get("/discover")
async def discover_trends(
    industry: str = Query(..., description="The industry to analyze (e.g., E-commerce, SaaS)"),
    niche: str = Query(..., description="Specific niche (e.g., Skincare, CRM tools)")
):
    """
    Discover current trending ad patterns and winning boilerplates for a niche.
    """
    trends = await boilerplate_service.discover_market_trends(industry, niche)
    if "error" in trends:
        raise HTTPException(status_code=500, detail=trends["error"])
    return trends

@router.get("/templates")
async def get_industry_templates(
    industry: str = Query(..., description="The industry to generate templates for")
):
    """
    Get 3 proven ad structural templates for a specific industry.
    """
    templates = await boilerplate_service.generate_industry_boilerplates(industry)
    return templates
