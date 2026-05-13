import logging
import json
import re
from google import genai
from app.config import settings

logger = logging.getLogger(__name__)

class AssistantService:
    def __init__(self):
        self.client = genai.Client(api_key=settings.gemini_api_key)
        self.model = settings.gemini_model or "gemini-1.5-flash"

    async def suggest_campaign_strategy(self, product_name: str, category: str, niche: str = ""):
        """Suggests campaign goals, audience, and CTA based on product context."""
        prompt = f"""
        Act as a Senior Growth Marketer for AdPulse.
        Provide a winning campaign strategy for:
        Product: {product_name}
        Category: {category}
        Niche: {niche}

        Return ONLY a JSON object with:
        {{
          "suggested_goal": "A short, high-impact campaign goal",
          "target_audience": "A detailed description of the ideal buyer persona",
          "cta_suggestion": "The best call-to-action for this product",
          "strategic_tip": "One high-level tip for this niche"
        }}
        """
        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=prompt
            )
            text = response.text
            json_match = re.search(r"\{.*\}", text, re.DOTALL)
            if not json_match:
                return None
            return json.loads(json_match.group(0))
        except Exception as e:
            logger.error(f"Campaign Assistant error: {e}")
            return None

    async def refine_brand_voice(self, raw_voice: str):
        """Transforms messy user notes into a polished brand voice instruction."""
        prompt = f"""
        Act as a Professional Copywriter.
        Transform the following rough notes into a polished, structured 'Brand Voice' instruction for an AI.
        Keep it concise but evocative.

        Rough Notes: {raw_voice}

        Return ONLY the refined text. No preamble.
        """
        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=prompt
            )
            return response.text.strip()
        except Exception as e:
            logger.error(f"Voice Refiner error: {e}")
            return raw_voice

assistant_service = AssistantService()
