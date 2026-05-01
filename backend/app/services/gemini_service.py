"""
Google Gemini API service for ad copy, image, and voiceover generation.
Uses tenacity for exponential backoff on rate limit errors.
"""
import asyncio
from typing import Optional
from tenacity import (
    retry,
    stop_after_attempt,
    wait_exponential,
    retry_if_exception_type,
)
import google.generativeai as genai
from app.config import settings
from app.models.ads import AdVariant
import structlog

logger = structlog.get_logger()


class GeminiService:
    def __init__(self):
        genai.configure(api_key=settings.gemini_api_key)
        self.text_model = genai.GenerativeModel("gemini-1.5-flash")
        self.vision_model = genai.GenerativeModel("gemini-1.5-pro")

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=2, max=10),
        retry=retry_if_exception_type(Exception),
    )
    async def generate_ad_copy(
        self,
        product: dict,
        brand_voice: str,
        platforms: list[str],
        tone: str,
        num_variants: int = 3,
    ) -> list[AdVariant]:
        """Generate ad copy variants for a product using Gemini."""
        platform_str = ", ".join(platforms)
        prompt = f"""
You are an expert marketing copywriter. Generate {num_variants} distinct ad copy variants for the following product.

Product: {product.get('title')}
Description: {product.get('description', 'No description provided')}
Price: {product.get('price', 'Not specified')}
Category: {product.get('category', 'General')}

Target Platforms: {platform_str}
Tone: {tone}
Brand Voice: {brand_voice or 'Professional and engaging'}

For each variant, provide:
- A compelling headline (max 60 chars)
- Ad copy body (max 150 chars for social media)
- A clear call-to-action text (max 20 chars)
- A variant label (A, B, C, etc.)

Format each variant as:
VARIANT [label]:
HEADLINE: [headline text]
COPY: [ad copy text]
CTA: [call to action]
---
"""
        response = await asyncio.to_thread(
            self.text_model.generate_content, prompt
        )
        return self._parse_ad_variants(response.text, num_variants)

    def _parse_ad_variants(self, text: str, num_variants: int) -> list[AdVariant]:
        """Parse Gemini's structured response into AdVariant objects."""
        variants = []
        sections = text.split("---")
        labels = ["A", "B", "C", "D", "E"]

        for i, section in enumerate(sections[:num_variants]):
            lines = [l.strip() for l in section.strip().split("\n") if l.strip()]
            headline, ad_copy, cta = "", "", "Learn More"

            for line in lines:
                if line.upper().startswith("HEADLINE:"):
                    headline = line.split(":", 1)[1].strip()
                elif line.upper().startswith("COPY:"):
                    ad_copy = line.split(":", 1)[1].strip()
                elif line.upper().startswith("CTA:"):
                    cta = line.split(":", 1)[1].strip()

            if ad_copy:
                variants.append(AdVariant(
                    variant_label=labels[i] if i < len(labels) else str(i + 1),
                    ad_copy=ad_copy,
                    headline=headline,
                    cta_text=cta,
                ))

        # Fallback if parsing fails
        if not variants:
            variants.append(AdVariant(
                variant_label="A",
                ad_copy=text[:150],
                headline="Check this out",
                cta_text="Learn More",
            ))

        return variants

    async def generate_ad_image(
        self,
        product_title: str,
        description: str,
        style: str = "product_showcase",
    ) -> Optional[str]:
        """
        Generate an ad image using Gemini Imagen.
        Returns a Supabase Storage URL after uploading.
        NOTE: Full implementation in Phase 4 — returns placeholder for now.
        """
        logger.info("Image generation placeholder", product=product_title)
        # TODO (Phase 4): Call Gemini Imagen API, upload to Supabase Storage
        return None

    async def generate_voiceover(
        self,
        script: str,
        voice_config: dict,
    ) -> str:
        """
        Generate voiceover audio from script text.
        Returns a Supabase Storage audio URL.
        NOTE: Full implementation in Phase 4 — returns placeholder for now.
        """
        logger.info("Voiceover generation placeholder", script_length=len(script))
        # TODO (Phase 4): Call Google TTS or Gemini audio API
        return "https://placeholder-audio-url.example.com/voiceover.mp3"
