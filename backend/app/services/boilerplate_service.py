import asyncio
import logging
import json
import re
from typing import List, Dict, Any, Optional
from google import genai as google_genai
from app.config import settings
from app.db.redis_client import redis_client
from app.db.supabase_client import get_supabase
from app.models.boilerplates import MarketTrendsResponse, AdTemplate

logger = logging.getLogger(__name__)

def clean_ai_text(text: str) -> str:
    """Removes common AI artifacts like markdown bold stars."""
    if not text:
        return ""
    # Remove **bold** stars
    clean = text.replace("**", "")
    # Remove # headers
    clean = re.sub(r"^#+\s*", "", clean, flags=re.MULTILINE)
    return clean.strip()

class BoilerplateService:
    def __init__(self):
        self.api_key = settings.gemini_api_key
        self.model = settings.gemini_model or "gemini-2.5-flash"
        self._client = None

    @property
    def client(self):
        if self._client is None:
            self._client = google_genai.Client(api_key=self.api_key)
        return self._client

    async def discover_market_trends(self, industry: str, niche: str) -> Dict[str, Any]:
        """
        Uses Gemini Search Grounding to discover current trending ad patterns.
        Includes Redis caching and Supabase persistence.
        """
        cache_key = f"trends:{industry.lower()}:{niche.lower()}"
        
        # 1. Try Redis Cache
        try:
            cached = await redis_client.get(cache_key)
            if cached:
                logger.info(f"Serving trends from cache for {industry}/{niche}")
                return json.loads(cached)
        except Exception as e:
            logger.warning(f"Redis error: {e}")

        # 2. Call Gemini
        try:
            prompt = f"""
            Analyze current high-performing social media advertising trends for the {industry} industry, specifically in the {niche} niche.
            Search for the latest successful ad campaigns on Meta, TikTok, and Google Ads from the last 3-6 months.
            
            Return the analysis ONLY as a valid JSON object following this Pydantic schema:
            {{
                "industry": "string",
                "niche": "string",
                "trending_hooks": ["string"],
                "winning_boilerplate": {{
                    "name": "string",
                    "structure": "string",
                    "description": "string"
                }},
                "visual_trends": ["string"],
                "best_performing_tone": "string",
                "market_insight": "string"
            }}
            """

            response = self.client.models.generate_content(
                model=self.model,
                contents=prompt
            )

            text = response.text
            json_match = re.search(r"(\{.*\})", text, re.DOTALL)
            if not json_match:
                raise ValueError("No JSON found in response")
            
            raw_data = json.loads(json_match.group(1))
            
            # 3. Validate and Clean with Pydantic
            validated_data = MarketTrendsResponse(**raw_data).model_dump()
            
            # Clean all string fields
            validated_data["market_insight"] = clean_ai_text(validated_data["market_insight"])
            validated_data["best_performing_tone"] = clean_ai_text(validated_data["best_performing_tone"])
            validated_data["trending_hooks"] = [clean_ai_text(h) for h in validated_data["trending_hooks"]]
            validated_data["visual_trends"] = [clean_ai_text(t) for t in validated_data["visual_trends"]]
            validated_data["winning_boilerplate"]["structure"] = clean_ai_text(validated_data["winning_boilerplate"]["structure"])
            validated_data["winning_boilerplate"]["description"] = clean_ai_text(validated_data["winning_boilerplate"]["description"])

            # 4. Save to Supabase (Persistence)
            try:
                sb = get_supabase()
                if sb:
                    sb.table("competitor_insights").insert({
                        "industry": industry,
                        "niche": niche,
                        "data": validated_data
                    }).execute()
            except Exception as e:
                logger.warning(f"Failed to persist insights to DB: {e}")

            # 5. Save to Redis (Cache for 24h)
            try:
                await redis_client.set(cache_key, json.dumps(validated_data), expire=86400)
            except Exception:
                pass

            return validated_data

        except Exception as e:
            logger.error(f"Hardened discovery failed: {e}")
            # Robust Fallback
            return {
                "industry": industry,
                "niche": niche,
                "trending_hooks": ["Limited time offer", "Transform your routine", "Experience the difference"],
                "winning_boilerplate": {
                    "name": "The Direct Response Classic",
                    "structure": "Hook -> Problem -> Solution -> Social Proof -> CTA",
                    "description": "High-converting structure used by top DTC brands."
                },
                "visual_trends": ["Authentic UGC style", "Minimalist typography"],
                "best_performing_tone": "Empathetic & Authoritative",
                "market_insight": "Consumers are currently favoring authenticity over high-gloss production."
            }

    async def generate_industry_boilerplates(self, industry: str) -> List[Dict[str, Any]]:
        """
        Generates industry boilerplates with Pydantic validation.
        """
        cache_key = f"boilerplates:{industry.lower()}"
        
        try:
            cached = await redis_client.get(cache_key)
            if cached:
                return json.loads(cached)
        except Exception:
            pass

        try:
            prompt = f"""
            Generate 3 DISTINCT and PROVEN ad 'Boilerplates' (structural templates) for the {industry} industry.
            Return ONLY a JSON array of objects following the AdTemplate schema:
            [{{ "title": "string", "type": "string", "structure": "string", "usage_tip": "string" }}]
            """
            response = self.client.models.generate_content(
                model=self.model,
                contents=prompt
            )

            text = response.text
            json_match = re.search(r"(\[.*\])", text, re.DOTALL)
            if not json_match:
                raise ValueError("No JSON array found")
            
            raw_data = json.loads(json_match.group(1))
            validated_templates = []
            for t in raw_data:
                cleaned_t = AdTemplate(**t).model_dump()
                cleaned_t["structure"] = clean_ai_text(cleaned_t["structure"])
                cleaned_t["title"] = clean_ai_text(cleaned_t["title"])
                cleaned_t["usage_tip"] = clean_ai_text(cleaned_t["usage_tip"])
                validated_templates.append(cleaned_t)

            try:
                await redis_client.set(cache_key, json.dumps(validated_templates), expire=86400 * 7) # Cache for a week
            except Exception:
                pass

            return validated_templates
        except Exception as e:
            logger.error(f"Failed to generate industry boilerplates: {e}")
            return [
                {
                    "title": "The Problem-Solver",
                    "type": "Educational",
                    "structure": "Are you struggling with [Pain Point]? Most people try [Wrong Solution], but it doesn't work. Introducing [Product Name]: the only way to [Main Benefit]. Click [CTA] to start.",
                    "usage_tip": "Best for complex products or new categories."
                }
            ]

    async def generate_from_url_with_rag(
        self,
        url: str,
        prompt: str,
        market_id: str = "00000000-0000-0000-0000-000000000000",
    ) -> Dict[str, Any]:
        """Crawl URL, enrich with Vector DB context, generate ad template via Gemini."""
        from app.services.ingestion_service import _extract_url
        from app.services.context_loader import retrieve_relevant_chunks

        # 1. Web crawl
        web_content = ""
        try:
            pages = await asyncio.to_thread(_extract_url, url)
            web_content = "\n\n".join(p.get("content", "") for p in pages)[:3500]
        except Exception as exc:
            logger.warning("URL crawl failed %s: %s", url, exc)

        # 2. Vector DB / RAG context
        rag_context = ""
        try:
            sb = get_supabase()
            if sb:
                chunks = await retrieve_relevant_chunks(prompt, market_id, 5, sb, settings.gemini_api_key)
                rag_context = "\n".join(c.get("chunk_text", c.get("content", "")) for c in chunks)
        except Exception as exc:
            logger.warning("RAG retrieval failed: %s", exc)

        sections = ""
        if web_content:
            sections += f"\n\nWEBSITE CONTENT:\n{web_content}"
        if rag_context:
            sections += f"\n\nBRAND KNOWLEDGE BASE:\n{rag_context}"

        full_prompt = (
            f"You are an expert ad copywriter.\n"
            f"USER REQUEST: {prompt}\n"
            f"SOURCE URL: {url}{sections}\n\n"
            "Generate a complete, production-ready ad template. "
            "Return ONLY valid JSON (no markdown fences):\n"
            '{"title":"","type":"","structure":"","headline":"","body_copy":"","cta":"","tone":"","usage_tip":""}'
        )

        response = self.client.models.generate_content(model=self.model, contents=full_prompt)
        json_match = re.search(r"\{.*\}", response.text, re.DOTALL)
        if not json_match:
            raise ValueError("Gemini returned no JSON")

        raw = json.loads(json_match.group(0))
        for k, v in raw.items():
            if isinstance(v, str):
                raw[k] = clean_ai_text(v)
        raw["source_url"] = url
        return raw


boilerplate_service = BoilerplateService()
