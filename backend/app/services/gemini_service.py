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
        # Use models configured via env (GEMINI_MODEL)
        self.text_model = genai.GenerativeModel(settings.gemini_model or "gemini-2.5-flash")
        # vision model may differ; allow explicit override via GEMINI_MODEL_VISION if needed
        self.vision_model = genai.GenerativeModel(settings.gemini_model or "gemini-2.5-flash")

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
        logger.info("Attempting Gemini image generation", product=product_title, style=style)
        prompt = f"Product: {product_title}\nDescription: {description}\nStyle: {style}\nGenerate a high-quality marketing image suitable for social media and product showcase."

        try:
            # Use the vision model to request an image generation. The google generative API
            # exposes GenerativeModel and convenience methods; call via thread to avoid blocking.
            def _sync_call():
                # Many genai wrappers provide an Images API; attempt common patterns.
                try:
                    # Preferred: use a dedicated image creation if available
                    if hasattr(genai, "Image") and hasattr(genai.Image, "create"):
                        return genai.Image.create(model=settings.gemini_model, prompt=prompt, size="1024x1024")
                    # Fallback to using GenerativeModel.generate_content which may support multimodal
                    return self.vision_model.generate_content(prompt)
                except Exception:
                    return None

            resp = await asyncio.to_thread(_sync_call)
            if not resp:
                return None

            # Try several patterns to extract an image URL or base64 payload
            # Pattern 1: genai.Image.create returns an object with 'image_uri' or 'url'
            if hasattr(resp, "image_uri"):
                return resp.image_uri
            if isinstance(resp, dict):
                for key in ("image_uri", "url", "imageUrl", "output"):
                    if key in resp and resp[key]:
                        return resp[key]

            # Pattern 2: GenerativeModel.generate_content may return text with an embedded URL
            # Attempt to find the first http(s) link in any text attribute
            text_candidates = []
            if hasattr(resp, "text"):
                text_candidates.append(getattr(resp, "text"))
            if hasattr(resp, "candidates") and resp.candidates:
                for c in resp.candidates:
                    text_candidates.append(getattr(c, "content", ""))

            import re
            for t in text_candidates:
                if not t:
                    continue
                m = re.search(r"https?://[\w\-\./%&=]+", str(t))
                if m:
                    return m.group(0)

            # If nothing found, return None to let caller use a placeholder
            return None
        except Exception as exc:
            logger.exception("Gemini image generation failed", error=str(exc))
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
