from pydantic import BaseModel
from typing import List, Optional

class BoilerplateStructure(BaseModel):
    name: str
    structure: str
    description: str

class MarketTrendsResponse(BaseModel):
    industry: str
    niche: str
    trending_hooks: List[str]
    winning_boilerplate: BoilerplateStructure
    visual_trends: List[str]
    best_performing_tone: str
    market_insight: str

class AdTemplate(BaseModel):
    title: str
    type: str
    structure: str
    usage_tip: str
