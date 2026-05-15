"""
NLP Brief Analyzer — Preprocessing Pipeline for Template Creation

Architecture:
  Layer 1: Statistical NLP (TF-IDF keyword extraction, n-gram analysis, regex NER)
  Layer 2: Semantic NLP   (Gemini-powered entity extraction, tone/intent classification)
  Layer 3: Quality Scoring (completeness heuristics + element detection)

This runs BEFORE the Gemini template generation call, providing structured
intelligence that makes the downstream prompt far more targeted.

Dependencies: scikit-learn (TF-IDF), re, json — no heavy NLP libraries needed.
"""

from __future__ import annotations

import json
import logging
import math
import re
from collections import Counter
from typing import List, Optional

from sklearn.feature_extraction.text import TfidfVectorizer

from app.config import settings
from app.models.brief_analysis import BriefAnalysis, ExtractedEntities

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────────────────
# Layer 1: Statistical NLP (runs locally, zero API calls)
# ─────────────────────────────────────────────────────────────────────────────

# Stopwords — marketing-domain-aware (standard English + filler marketing words)
_STOP_WORDS = frozenset({
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "do", "does", "did", "will", "would", "could",
    "should", "may", "might", "shall", "can", "need", "dare", "ought",
    "used", "to", "of", "in", "for", "on", "with", "at", "by", "from",
    "as", "into", "through", "during", "before", "after", "above", "below",
    "between", "out", "off", "over", "under", "again", "further", "then",
    "once", "here", "there", "when", "where", "why", "how", "all", "both",
    "each", "few", "more", "most", "other", "some", "such", "no", "nor",
    "not", "only", "own", "same", "so", "than", "too", "very", "just",
    "don", "now", "and", "but", "or", "if", "while", "about", "up",
    "also", "i", "me", "my", "we", "our", "you", "your", "he", "she",
    "it", "its", "they", "them", "their", "this", "that", "these", "those",
    "what", "which", "who", "whom", "want", "create", "make", "campaign",
    "ad", "ads", "run", "running", "generate", "please", "help", "like",
    "using", "use", "get", "good", "great", "best", "new", "really",
})

# Platform synonyms mapping
_PLATFORM_MAP = {
    "instagram": "instagram", "ig": "instagram", "insta": "instagram",
    "facebook": "facebook", "fb": "facebook", "meta": "facebook",
    "twitter": "twitter", "x": "twitter",
    "tiktok": "tiktok", "tik tok": "tiktok",
    "youtube": "youtube", "yt": "youtube",
    "linkedin": "linkedin",
    "pinterest": "pinterest",
    "google ads": "google_ads", "google": "google_ads",
    "snapchat": "snapchat",
}

# Goal/intent keywords
_GOAL_KEYWORDS = {
    "launch": ["launch", "launching", "introduce", "introducing", "debut", "unveil", "release", "rollout"],
    "awareness": ["awareness", "brand awareness", "visibility", "reach", "exposure", "recognition"],
    "conversion": ["conversion", "convert", "sales", "sell", "purchase", "buy", "checkout", "revenue"],
    "engagement": ["engagement", "engage", "interact", "comment", "share", "viral", "community"],
    "retargeting": ["retarget", "retargeting", "re-engage", "cart abandonment", "win back", "lapsed"],
    "seasonal": ["summer", "winter", "spring", "fall", "holiday", "christmas", "diwali", "black friday",
                  "new year", "valentine", "mother's day", "father's day", "festive", "seasonal"],
}

# Tone indicators (word → tone mapping)
_TONE_INDICATORS = {
    "urgent": ["limited", "hurry", "fast", "quick", "now", "today", "last chance",
               "don't miss", "act now", "running out", "exclusive", "deadline", "flash"],
    "aspirational": ["dream", "transform", "elevate", "radiant", "glow", "luxe",
                     "premium", "ultimate", "discover", "journey", "empower", "inspire"],
    "educational": ["learn", "how to", "guide", "tips", "understand", "science",
                    "ingredients", "benefits", "why", "explained", "fact", "research"],
    "playful": ["fun", "love", "enjoy", "happy", "excited", "cool", "awesome",
                "wow", "amazing", "play", "vibe", "mood", "slay"],
    "luxury": ["luxury", "premium", "exclusive", "bespoke", "artisan", "crafted",
               "heritage", "timeless", "refined", "sophisticated", "opulent", "elite"],
    "professional": ["professional", "enterprise", "solution", "efficiency",
                     "productivity", "optimize", "ROI", "scalable", "reliable"],
}

# Industry detection patterns
_INDUSTRY_PATTERNS = {
    "skincare": ["skincare", "serum", "moisturizer", "sunscreen", "cleanser",
                 "glow", "skin", "dermatologist", "acne", "anti-aging", "collagen", "retinol"],
    "fashion": ["fashion", "clothing", "apparel", "wear", "style", "outfit",
                "streetwear", "collection", "designer", "wardrobe", "shoes", "accessories"],
    "saas": ["saas", "software", "platform", "app", "dashboard", "analytics",
             "subscription", "api", "cloud", "integration", "workflow", "automation"],
    "fintech": ["fintech", "banking", "investment", "trading", "crypto", "wallet",
                "payment", "loan", "insurance", "portfolio", "finance", "stock"],
    "food": ["food", "restaurant", "recipe", "meal", "cooking", "organic",
             "vegan", "delivery", "snack", "beverage", "coffee", "tea"],
    "fitness": ["fitness", "gym", "workout", "exercise", "yoga", "protein",
                "supplement", "health", "wellness", "training", "body", "muscle"],
    "ecommerce": ["ecommerce", "e-commerce", "shop", "store", "product",
                  "cart", "checkout", "shipping", "order", "retail", "marketplace"],
    "education": ["education", "course", "learn", "student", "teacher",
                  "university", "certificate", "bootcamp", "workshop", "training"],
}

# Layout recommendations based on intent
_INTENT_TO_LAYOUTS = {
    "product_launch":  ["hero_left_text", "split_screen", "centered_card"],
    "seasonal":        ["lifestyle_overlay", "urgency_banner", "hero_left_text"],
    "retargeting":     ["urgency_banner", "social_proof", "centered_card"],
    "awareness":       ["lifestyle_overlay", "hero_left_text", "minimal_product"],
    "conversion":      ["urgency_banner", "social_proof", "split_screen"],
    "engagement":      ["social_proof", "lifestyle_overlay", "split_screen"],
    "general":         ["hero_left_text", "centered_card", "split_screen"],
}


def _tokenize(text: str) -> List[str]:
    """Lowercase tokenization with basic cleaning."""
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s\-']", " ", text)
    tokens = text.split()
    return [t.strip("'-") for t in tokens if len(t.strip("'-")) > 1]


def _extract_keywords_tfidf(text: str, top_n: int = 10) -> List[str]:
    """
    Extract top-N keywords using TF-IDF on the brief.

    We create a small corpus: the brief itself + a synthetic "background"
    document of marketing filler words. This ensures TF-IDF highlights
    the terms that are *specific* to this brief, not generic marketing jargon.
    """
    if not text or len(text.strip()) < 10:
        return []

    # Background doc = common marketing words that should get LOW scores
    background = (
        "campaign ad ads marketing brand product launch awareness conversion "
        "engagement social media platform target audience customer create generate "
        "help please make run running want need good great best new"
    )

    try:
        vectorizer = TfidfVectorizer(
            stop_words=list(_STOP_WORDS),
            max_features=50,
            ngram_range=(1, 1),
            min_df=1,
            max_df=1.0,
        )
        tfidf_matrix = vectorizer.fit_transform([text, background])
        feature_names = vectorizer.get_feature_names_out()

        # Get scores for the brief (row 0), not the background (row 1)
        scores = tfidf_matrix[0].toarray().flatten()
        scored_words = sorted(
            zip(feature_names, scores), key=lambda x: x[1], reverse=True
        )
        return [word for word, score in scored_words[:top_n] if score > 0.0]
    except Exception as exc:
        logger.warning("TF-IDF extraction failed: %s", exc)
        return []


def _extract_bigrams(text: str, top_n: int = 5) -> List[str]:
    """Extract significant bigrams (2-word phrases) using TF-IDF."""
    if not text or len(text.strip()) < 15:
        return []
    try:
        vectorizer = TfidfVectorizer(
            stop_words=list(_STOP_WORDS),
            ngram_range=(2, 2),
            max_features=20,
            min_df=1,
        )
        tfidf_matrix = vectorizer.fit_transform([text])
        feature_names = vectorizer.get_feature_names_out()
        scores = tfidf_matrix[0].toarray().flatten()
        scored = sorted(zip(feature_names, scores), key=lambda x: x[1], reverse=True)
        return [phrase for phrase, score in scored[:top_n] if score > 0.0]
    except Exception:
        return []


def _detect_platforms(text: str) -> List[str]:
    """Detect social/ad platforms mentioned in the brief."""
    text_lower = text.lower()
    found = set()
    for keyword, platform in _PLATFORM_MAP.items():
        # Use word boundary to avoid false positives (e.g., "x" in "luxury")
        if len(keyword) <= 2:
            pattern = rf"\b{re.escape(keyword)}\b"
            if re.search(pattern, text_lower):
                found.add(platform)
        elif keyword in text_lower:
            found.add(platform)
    return list(found)


def _detect_goals(text: str) -> List[str]:
    """Detect campaign goals/intents from keyword matching."""
    text_lower = text.lower()
    detected = []
    for goal, keywords in _GOAL_KEYWORDS.items():
        for kw in keywords:
            if kw in text_lower:
                detected.append(goal)
                break
    return detected


def _classify_tone(text: str) -> str:
    """Classify the dominant tone of the brief based on keyword frequency."""
    text_lower = text.lower()
    scores: dict[str, int] = {}
    for tone, indicators in _TONE_INDICATORS.items():
        score = sum(1 for kw in indicators if kw in text_lower)
        if score > 0:
            scores[tone] = score
    if not scores:
        return "professional"
    return max(scores, key=scores.get)


def _classify_intent(goals: List[str], text: str) -> str:
    """Determine the primary campaign intent from detected goals."""
    if not goals:
        text_lower = text.lower()
        if any(w in text_lower for w in ["launch", "new", "introduce", "debut"]):
            return "product_launch"
        if any(w in text_lower for w in ["sale", "discount", "offer", "deal"]):
            return "conversion"
        return "general"
    # Priority order
    priority = ["product_launch", "seasonal", "retargeting", "conversion", "engagement", "awareness"]
    for intent in priority:
        if intent in goals or intent.replace("_", " ") in goals:
            return intent
    # Map goal names to intent names
    goal_to_intent = {
        "launch": "product_launch", "seasonal": "seasonal",
        "retargeting": "retargeting", "conversion": "conversion",
        "engagement": "engagement", "awareness": "awareness",
    }
    for g in goals:
        if g in goal_to_intent:
            return goal_to_intent[g]
    return goals[0] if goals else "general"


def _detect_industry(text: str) -> str:
    """Detect the industry vertical from keyword frequency."""
    text_lower = text.lower()
    scores: dict[str, int] = {}
    for industry, keywords in _INDUSTRY_PATTERNS.items():
        score = sum(1 for kw in keywords if kw in text_lower)
        if score > 0:
            scores[industry] = score
    if not scores:
        return "general"
    return max(scores, key=scores.get)


def _extract_audience_segments(text: str) -> List[str]:
    """Extract audience/demographic descriptors using regex patterns."""
    segments = []
    # Age ranges: "18-25", "women 25-35", "men aged 30-45"
    age_patterns = re.findall(
        r"(?:(?:men|women|people|adults|teens|youth|males?|females?|aged?)\s+)?"
        r"(\d{1,2}\s*[-–to]+\s*\d{1,2})",
        text, re.IGNORECASE
    )
    for match in age_patterns:
        segments.append(match.strip())

    # Demographic descriptors
    demo_patterns = [
        r"(?:targeting|target|for|aimed at)\s+([\w\s]+?)(?:\.|,|who|that|$)",
    ]
    for pattern in demo_patterns:
        matches = re.findall(pattern, text, re.IGNORECASE)
        for m in matches:
            cleaned = m.strip()
            if 3 < len(cleaned) < 60:
                segments.append(cleaned)

    return segments[:5]  # Limit to 5


def _compute_quality_score(
    text: str, entities: ExtractedEntities, keywords: List[str]
) -> tuple[float, List[str]]:
    """
    Score the brief's completeness (0.0 to 1.0).
    Returns (score, list_of_missing_elements).
    """
    score = 0.0
    missing = []
    word_count = len(text.split())

    # Length check (5 pts)
    if word_count >= 30:
        score += 0.15
    elif word_count >= 15:
        score += 0.08
    else:
        missing.append("Brief is too short — aim for 30+ words for best results")

    # Product/brand mention (20 pts)
    if entities.product_names:
        score += 0.20
    else:
        missing.append("No product or brand name detected")

    # Audience (20 pts)
    if entities.audience_segments:
        score += 0.20
    else:
        missing.append("No target audience specified (e.g., 'women 25-35')")

    # Goals/objectives (15 pts)
    if entities.goals:
        score += 0.15
    else:
        missing.append("No campaign goal detected (e.g., 'launch', 'drive sales', 'increase awareness')")

    # Keywords richness (10 pts)
    if len(keywords) >= 5:
        score += 0.10
    elif len(keywords) >= 3:
        score += 0.05

    # Value propositions or pain points (10 pts)
    if entities.value_propositions or entities.pain_points:
        score += 0.10
    else:
        missing.append("No key benefit or pain point mentioned")

    # Platform mention (10 pts)
    if entities.platforms:
        score += 0.10

    return min(round(score, 2), 1.0), missing


def _build_refined_rag_query(
    keywords: List[str], bigrams: List[str], entities: ExtractedEntities
) -> str:
    """
    Build an optimized query string for vector search.
    Uses only high-signal terms — no filler, no stopwords, no pure numbers.
    """
    parts = []
    # Product names first (highest signal)
    parts.extend(entities.product_names)
    # Value props (high-signal compound phrases)
    parts.extend(entities.value_propositions[:2])
    # Bigrams (compound concepts like "clean beauty"), filter out numeric-only
    for bg in bigrams[:4]:
        if not re.match(r"^[\d\s\-]+$", bg):
            parts.append(bg)
    # Top keywords, filter out pure numbers and very short tokens
    for kw in keywords[:6]:
        if len(kw) > 2 and not kw.isdigit():
            parts.append(kw)
    # Deduplicate while preserving order
    seen: set[str] = set()
    deduped: list[str] = []
    for p in parts:
        lower = p.lower().strip()
        if lower and lower not in seen:
            seen.add(lower)
            deduped.append(p)
    return " ".join(deduped[:10])


# ─────────────────────────────────────────────────────────────────────────────
# Layer 2: Semantic NLP (Gemini-powered — deeper entity extraction)
# ─────────────────────────────────────────────────────────────────────────────


async def _gemini_extract_entities(text: str) -> dict:
    """
    Use Gemini to extract marketing-specific entities that are hard
    to catch with regex (product names, value props, pain points).
    """
    try:
        from google import genai as google_genai

        client = google_genai.Client(api_key=settings.gemini_api_key)
        model = settings.gemini_model or "gemini-2.5-flash"

        response = client.models.generate_content(
            model=model,
            contents=(
                "You are a marketing NLP entity extractor. Analyze this campaign brief and "
                "extract the following entities. Return ONLY valid JSON, no markdown.\n\n"
                f"Brief: \"{text}\"\n\n"
                "{\n"
                '  "product_names": ["list of product or brand names mentioned"],\n'
                '  "competitors": ["competitor names if mentioned"],\n'
                '  "pain_points": ["customer problems or pain points referenced"],\n'
                '  "value_propositions": ["key benefits or USPs mentioned"],\n'
                '  "audience_descriptors": ["additional audience details"]\n'
                "}"
            ),
        )
        raw = (response.text or "").strip().strip("`")
        if raw.startswith("json"):
            raw = raw[4:].strip()
        return json.loads(raw)
    except Exception as exc:
        logger.warning("Gemini entity extraction failed: %s", exc)
        return {}


# ─────────────────────────────────────────────────────────────────────────────
# Main Analyzer Class
# ─────────────────────────────────────────────────────────────────────────────


class NLPBriefAnalyzer:
    """
    Complete NLP preprocessing pipeline for campaign briefs.

    Usage:
        analyzer = NLPBriefAnalyzer()
        analysis = await analyzer.analyze("Launch a summer campaign for Aurora Glow Serum...")
        # analysis is a BriefAnalysis object
    """

    async def analyze(self, brief: str) -> BriefAnalysis:
        """
        Run the full 3-layer NLP pipeline on a campaign brief.

        Layer 1 (Statistical): TF-IDF keywords, bigrams, regex NER, tone/intent
        Layer 2 (Semantic):    Gemini entity extraction for product names, USPs, pain points
        Layer 3 (Quality):     Completeness scoring and missing element detection
        """
        if not brief or len(brief.strip()) < 5:
            return BriefAnalysis(
                brief_quality_score=0.0,
                missing_elements=["Brief is empty or too short"],
            )

        # ── Layer 1: Statistical NLP ─────────────────────────────────────────
        keywords = _extract_keywords_tfidf(brief)
        bigrams = _extract_bigrams(brief)
        platforms = _detect_platforms(brief)
        goals = _detect_goals(brief)
        tone = _classify_tone(brief)
        intent = _classify_intent(goals, brief)
        industry = _detect_industry(brief)
        audience_segments = _extract_audience_segments(brief)

        word_count = len(brief.split())
        sentence_count = len(re.split(r"[.!?]+", brief.strip()))

        # ── Layer 2: Semantic NLP (Gemini) ───────────────────────────────────
        gemini_entities = await _gemini_extract_entities(brief)

        # Merge regex-detected + Gemini-detected entities
        product_names = list(set(gemini_entities.get("product_names", [])))
        competitors = list(set(gemini_entities.get("competitors", [])))
        pain_points = list(set(gemini_entities.get("pain_points", [])))
        value_props = list(set(gemini_entities.get("value_propositions", [])))

        # Merge audience from both sources
        gemini_audience = gemini_entities.get("audience_descriptors", [])
        all_audience = list(set(audience_segments + gemini_audience))

        entities = ExtractedEntities(
            product_names=product_names,
            audience_segments=all_audience,
            platforms=platforms,
            competitors=competitors,
            goals=goals,
            pain_points=pain_points,
            value_propositions=value_props,
        )

        # ── Layer 3: Quality Scoring ─────────────────────────────────────────
        quality_score, missing = _compute_quality_score(brief, entities, keywords)

        # ── Build refined RAG query ──────────────────────────────────────────
        refined_query = _build_refined_rag_query(keywords, bigrams, entities)

        # ── Suggest layouts based on intent ──────────────────────────────────
        suggested_layouts = _INTENT_TO_LAYOUTS.get(intent, _INTENT_TO_LAYOUTS["general"])

        return BriefAnalysis(
            entities=entities,
            keywords=keywords,
            bigrams=bigrams,
            tone=tone,
            intent=intent,
            industry_vertical=industry,
            brief_quality_score=quality_score,
            missing_elements=missing,
            word_count=word_count,
            sentence_count=sentence_count,
            refined_rag_query=refined_query,
            suggested_layout_hints=suggested_layouts,
        )


# Module-level singleton
brief_analyzer = NLPBriefAnalyzer()
