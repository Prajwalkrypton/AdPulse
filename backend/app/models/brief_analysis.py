"""
Pydantic models for NLP Brief Analysis — Phase 1

Defines the structured output of the NLP preprocessing pipeline.
Used by template_service to produce higher-quality, tone-aware templates.
"""

from pydantic import BaseModel, Field
from typing import List, Optional


class ExtractedEntities(BaseModel):
    """Named entities extracted from the campaign brief via NLP."""
    product_names: List[str] = Field(default_factory=list, description="Product/brand names detected in the brief")
    audience_segments: List[str] = Field(default_factory=list, description="Target audience descriptors (e.g., 'women 25-35')")
    platforms: List[str] = Field(default_factory=list, description="Social/ad platforms mentioned (e.g., 'instagram', 'facebook')")
    competitors: List[str] = Field(default_factory=list, description="Competitor brand/product names mentioned")
    goals: List[str] = Field(default_factory=list, description="Campaign objectives (e.g., 'launch', 'awareness', 'conversion')")
    pain_points: List[str] = Field(default_factory=list, description="Customer pain points or problems mentioned")
    value_propositions: List[str] = Field(default_factory=list, description="USPs or value props mentioned")


class BriefAnalysis(BaseModel):
    """
    Complete NLP analysis of a campaign brief.
    Produced by NLPBriefAnalyzer before template generation.
    """
    # --- Core NLP outputs ---
    entities: ExtractedEntities = Field(default_factory=ExtractedEntities)
    keywords: List[str] = Field(default_factory=list, description="TF-IDF extracted keywords (top-10, ranked by importance)")
    bigrams: List[str] = Field(default_factory=list, description="Significant 2-word phrases from the brief")

    # --- Semantic classification ---
    tone: str = Field(default="professional", description="Detected tone: aspirational, urgent, educational, playful, luxury, professional")
    intent: str = Field(default="general", description="Campaign intent: product_launch, seasonal, retargeting, awareness, conversion, engagement")
    industry_vertical: str = Field(default="general", description="Detected industry: skincare, fashion, saas, fintech, food, fitness, etc.")

    # --- Quality metrics ---
    brief_quality_score: float = Field(default=0.5, ge=0.0, le=1.0, description="Completeness score (0-1): how actionable the brief is")
    missing_elements: List[str] = Field(default_factory=list, description="Suggested additions to improve the brief")
    word_count: int = Field(default=0)
    sentence_count: int = Field(default=0)

    # --- Derived outputs ---
    refined_rag_query: str = Field(default="", description="Optimized query string for vector search (keywords-only, no filler)")
    suggested_layout_hints: List[str] = Field(default_factory=list, description="Recommended layout types based on intent analysis")
