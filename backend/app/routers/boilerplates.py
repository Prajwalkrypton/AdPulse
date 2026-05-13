import json
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from typing import Optional
from app.services.boilerplate_service import boilerplate_service
from app.services.clerk_auth import get_current_user
from app.db.supabase_client import get_supabase

router = APIRouter(prefix="/boilerplates", tags=["Boilerplates"])


class GenerateFromUrlRequest(BaseModel):
    url: str
    prompt: str
    market_id: str = "00000000-0000-0000-0000-000000000000"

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
    """Get 3 proven ad structural templates for a specific industry."""
    templates = await boilerplate_service.generate_industry_boilerplates(industry)
    return templates


@router.post("/generate-from-url")
async def generate_from_url(
    req: GenerateFromUrlRequest,
    _user: str = Depends(get_current_user),
):
    """Crawl a URL, enrich with Vector DB context, and generate a custom ad template."""
    try:
        template = await boilerplate_service.generate_from_url_with_rag(
            url=req.url,
            prompt=req.prompt,
            market_id=req.market_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Generation failed: {exc}")

    template_id = str(uuid.uuid4())
    template["id"] = template_id
    template["market_id"] = req.market_id

    # Persist to Supabase
    try:
        sb = get_supabase()
        if sb:
            sb.table("competitor_insights").insert({
                "id": template_id,
                "industry": template.get("type", "Custom"),
                "niche": req.prompt[:120],
                "data": template,
            }).execute()
    except Exception:
        pass

    # Persist to MinIO as JSON blob
    try:
        from app.services.minio_service import upload_file
        blob = json.dumps(template, ensure_ascii=False).encode()
        upload_file(
            bucket="templates",
            object_path=f"{req.market_id}/{template_id}.json",
            data=blob,
            content_type="application/json",
        )
    except Exception:
        pass

    return template
