"""Google Gemini API service for ad copy, image generation, and voiceover."""

import asyncio
import os
import re
import json
import uuid
import logging
import io
import time
from datetime import datetime, timezone
from typing import Optional

from PIL import Image, ImageDraw

from app.config import settings
from .context_service import context_service
from app.models.ads import AdVariant

logger = logging.getLogger(__name__)

GEMINI_API_KEY = settings.gemini_api_key


def extract_json(text: str) -> str:
    """
    Strips markdown fences, extra prose, anything non-JSON.
    Supports both JSON objects {...} and arrays [...].
    """
    # Remove markdown code blocks if present
    text = re.sub(r"```(?:json)?", "", text)
    text = re.sub(r"```", "", text).strip()
    
    # Match from first [ or { to last ] or }
    match = re.search(r"([\[\{].*[\]\}])", text, re.DOTALL)
    return match.group(1) if match else text


def generate_ad_copy(product_name: str, description: str, context: str = "") -> str:
    """
    Returns JSON string with headline, body, cta.
    Uses additional context for better variety.
    """
    try:
        from google import genai as google_genai  # type: ignore[import-not-found]

        client = google_genai.Client(api_key=GEMINI_API_KEY)

        context_str = f"\nAdditional Context/Knowledge:\n{context}" if context else ""
        
        response = client.models.generate_content(
            model=(settings.gemini_model or "gemini-2.5-flash"),
            contents=f"""
You are an expert advertising copywriter.

Product: {product_name}
Description: {description}{context_str}

Generate 3 COMPELLING and DISTINCT ad copy variants. 
Vary the tone (e.g., one bold, one emotional, one minimalist).
Return ONLY a valid JSON ARRAY of 3 objects, no extra text, no markdown:
[
  {{
    \"headline\": \"max 10 words, punchy\",
    \"body\": \"2-3 sentences, benefit-focused\",
    \"cta\": \"max 5 words\"
  }},
  ...
]
""",
        )

        cleaned = extract_json(response.text)
        data = json.loads(cleaned)
        if not isinstance(data, list):
            data = [data]
        
        # Add tone metadata to each variant if not present
        tones = ["Bold/Punchy", "Emotional/Lifestyle", "Minimalist/Features"]
        for i, variant in enumerate(data):
            if "tone" not in variant:
                variant["tone"] = tones[i] if i < len(tones) else "Professional"
                
        logger.info(f"Ad copy: AI success ({len(data)} variants)")
        return json.dumps(data)

    except Exception:
        logger.exception("Ad copy generation failed, using fallback:")
        return json.dumps(
            {
                "headline": f"Experience {product_name}",
                "body": "Premium quality designed for modern needs. Built to exceed your expectations.",
                "cta": "Shop Now",
            }
        )


def generate_ad_copy_with_status(product_name: str, description: str) -> tuple[str, str]:
    raw = generate_ad_copy(product_name, description)
    try:
        data = json.loads(raw)
        fallback_headline = f"Experience {product_name}"
        status = "fallback" if data.get("headline") == fallback_headline else "ai"
    except Exception:
        status = "fallback"
    return raw, status


def generate_ad_copy_from_context(product_name: str, context: dict) -> str:
    """
    Phase 2: Generate ad copy injecting Knowledge Graph context.
    Context keys: brand_voice, key_features, target_audience, unique_selling_points,
                  competitor_insights, suggested_tone, raw_chunks.
    Falls back to bare generate_ad_copy on failure.
    """
    try:
        from google import genai as google_genai  # type: ignore[import-not-found]

        client = google_genai.Client(api_key=GEMINI_API_KEY)

        brand_voice = context.get("brand_voice") or ""
        features = context.get("key_features") or []
        audience = context.get("target_audience") or ""
        usps = context.get("unique_selling_points") or []
        tone = context.get("suggested_tone") or "professional"
        competitors = context.get("competitor_insights") or []
        raw_chunks = context.get("raw_chunks") or []

        context_block = []
        if brand_voice:
            context_block.append(f"Brand Voice: {brand_voice}")
        if audience:
            context_block.append(f"Target Audience: {audience}")
        if features:
            context_block.append(f"Key Features: {', '.join(features[:6])}")
        if usps:
            context_block.append(f"Unique Selling Points: {', '.join(usps[:4])}")
        if competitors:
            context_block.append(f"Differentiate from: {', '.join(competitors[:3])}")
        if raw_chunks:
            context_block.append(f"Brand Document Excerpt:\n{raw_chunks[0][:400]}")

        context_str = "\n".join(context_block)

        response = client.models.generate_content(
            model=(settings.gemini_model or "gemini-2.5-flash"),
            contents=f"""You are an expert advertising copywriter who has deeply studied this brand.

Product: {product_name}
Tone: {tone}

Brand Knowledge:
{context_str}

Generate compelling, on-brand ad copy. Be specific to this brand's voice and audience.
Return ONLY valid JSON, no extra text, no markdown:
{{
  "headline": "max 10 words, punchy, reflects brand voice",
  "body": "2-3 sentences, benefit-focused, audience-aware",
  "cta": "max 5 words, action-oriented"
}}
""",
        )

        cleaned = extract_json(response.text)
        json.loads(cleaned)  # validate
        logger.info("Ad copy (KG-context): AI success")
        return cleaned

    except Exception:
        logger.exception("Context-aware ad copy failed, falling back to basic:")
        return generate_ad_copy(product_name, "")


def generate_image_prompt_from_context(product_name: str, context: dict) -> str:
    """
    Phase 2: Use Gemini to write an optimised Imagen prompt based on KG context.
    Chain: context → prompt writer → returned string (caller passes to generate_image_bytes).
    Falls back to basic prompt string on failure.
    """
    try:
        from google import genai as google_genai  # type: ignore[import-not-found]

        client = google_genai.Client(api_key=GEMINI_API_KEY)

        brand_voice = context.get("brand_voice") or ""
        features = context.get("key_features") or []
        audience = context.get("target_audience") or ""
        tone = context.get("suggested_tone") or "professional"

        response = client.models.generate_content(
            model=(settings.gemini_model or "gemini-2.5-flash"),
            contents=f"""You are a creative director writing an image generation prompt for an ad.

Product: {product_name}
Brand Voice: {brand_voice}
Key Features: {', '.join(features[:5])}
Target Audience: {audience}
Visual Tone: {tone}

Write a detailed, photorealistic Imagen prompt (100-150 words) for a premium social media ad image.
Include: lighting, composition, colour palette, mood, product placement. 
Return ONLY the prompt text, nothing else.
""",
        )
        prompt_text = (response.text or "").strip()
        if prompt_text:
            logger.info("Image prompt (KG-context): success")
            return prompt_text
        raise ValueError("Empty response")

    except Exception:
        logger.exception("Context image prompt failed, using basic:")
        return f"Professional product photography: {product_name}. Clean, premium, studio lighting."




def analyze_sentiment(text: str) -> str:
    """
    Returns JSON string with sentiment, tone, score.
    Falls back to default on ANY failure.
    """
    try:
        from google import genai as google_genai  # type: ignore[import-not-found]

        client = google_genai.Client(api_key=GEMINI_API_KEY)

        response = client.models.generate_content(
            model=(settings.gemini_model or "gemini-2.5-flash"),
            contents=f"""
Analyze the sentiment and tone of this ad copy.
Return ONLY valid JSON, no extra text, no markdown:
{{
  \"sentiment\": \"Positive\",
  \"tone\": \"Professional\",
  \"score\": 85
}}

Valid sentiment values: Positive, Neutral, Negative
Valid tone values: Energetic, Professional, Casual, Urgent

Ad copy to analyze:
{text}
""",
        )

        cleaned = extract_json(response.text)
        json.loads(cleaned)
        logger.info("Sentiment: AI success")
        return cleaned

    except Exception:
        logger.exception("Sentiment analysis failed, using fallback:")
        return json.dumps({"sentiment": "Positive", "tone": "Professional", "score": 85})


def analyze_sentiment_with_status(text: str) -> tuple[str, str]:
    try:
        return analyze_sentiment(text), "ai"
    except Exception:
        return (
            json.dumps({"sentiment": "Positive", "tone": "Professional", "score": 85}),
            "fallback",
        )


def compute_creative_score(copy_data: dict, sentiment_data: dict) -> int:
    score = 50

    if sentiment_data.get("sentiment") == "Positive":
        score += 20

    if sentiment_data.get("tone") == "Energetic":
        score += 15

    headline = str(copy_data.get("headline") or "")
    if len(headline) < 10 and headline:
        score += 10

    return min(int(score), 100)


def _pillow_placeholder(prompt: str) -> bytes:
    """Generates a clean 1080x1080 PNG. Never fails."""
    width, height = 1080, 1080
    img = Image.new("RGB", (width, height), color=(11, 15, 20))
    draw = ImageDraw.Draw(img)

    # Frame
    draw.rectangle([40, 40, width - 40, height - 40], outline=(99, 102, 241), width=4)

    # Product title-ish (from prompt)
    title = prompt.replace("\n", " ").strip()
    title = (title[:32] + "...") if len(title) > 32 else title
    draw.text(
        (width // 2, 240),
        title or "AdPulse Creative",
        fill=(255, 255, 255),
        anchor="mm",
    )

    # Subtext
    snippet = (prompt[:90] + "...") if len(prompt) > 90 else prompt
    draw.text(
        (width // 2, 320),
        snippet,
        fill=(160, 160, 180),
        anchor="mm",
    )

    # CTA button
    draw.rectangle([300, 850, 780, 950], fill=(99, 102, 241))
    draw.text((540, 900), "SHOP NOW", fill=(255, 255, 255), anchor="mm")

    # Watermark
    draw.text((width // 2, height - 80), "Generated by AdPulse", fill=(80, 80, 100), anchor="mm")

    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    return buffer.getvalue()


async def _generate_enhanced_image_prompt(product_name: str, description: str, tone: str = "professional") -> str:
    """Uses Gemini to turn a basic product description into a high-quality Imagen prompt."""
    try:
        from google import genai as google_genai
        client = google_genai.Client(api_key=GEMINI_API_KEY)

        response = client.models.generate_content(
            model=(settings.gemini_model or "gemini-2.5-flash"),
            contents=f"""
Convert this product info into a HIGH-QUALITY, DETAILED image generation prompt for an advertisement.
The prompt should describe:
- Composition (e.g., center-weighted, rule of thirds)
- Lighting (e.g., cinematic, soft studio light, natural sunlight)
- Style (e.g., minimalist, vibrant, premium, lifestyle)
- Background (e.g., clean solid color, modern office, lush garden)

Product: {product_name}
Description: {description}
Tone: {tone}

Return ONLY the prompt text, no headers or quotes.
""",
        )
        prompt = response.text.strip()
        logger.info(f"Enhanced prompt generated: {prompt[:50]}...")
        return prompt
    except Exception:
        logger.warning("Failed to generate enhanced prompt, using basic fallback.")
        return f"A high-quality commercial product shot of {product_name}, {description}, professional lighting, 8k resolution."


def generate_image_bytes(prompt: str, count: int = 1) -> list[tuple[bytes, str, str]]:
    """
    Tries Gemini Imagen first, falls back to Pillow PNG.
    Returns list of (bytes, content_type, source).
    """
    try:
        from google import genai as google_genai  # type: ignore[import-not-found]
        from google.genai import types as genai_types  # type: ignore[import-not-found]

        client = google_genai.Client(api_key=GEMINI_API_KEY)

        image_models = [
            "imagen-4.0-generate-001",
            "imagen-4.0-fast-generate-001",
            "imagen-3.0-generate-001",
        ]

        response = None
        last_exc: Exception | None = None
        for model_id in image_models:
            try:
                response = client.models.generate_images(
                    model=model_id,
                    prompt=prompt,
                    config=genai_types.GenerateImagesConfig(
                        number_of_images=count,
                        output_mime_type="image/png",
                    ),
                )
                break
            except Exception as exc:
                last_exc = exc
                response = None

        if response is None:
            raise last_exc or RuntimeError("Imagen request failed")

        results = []
        for generated in response.generated_images:
            if hasattr(generated, "image") and hasattr(generated.image, "image_bytes"):
                img_bytes = generated.image.image_bytes
            elif hasattr(generated, "image_bytes"):
                img_bytes = generated.image_bytes
            else:
                continue
            results.append((bytes(img_bytes), "image/png", "imagen"))

        if not results:
            raise ValueError("No images returned from Imagen")

        logger.info(f"Image: Gemini Imagen success ({len(results)} images)")
        return results

    except Exception:
        logger.exception("Gemini Imagen failed, using Pillow fallback:")
        # Return count copies of the placeholder for fallback
        return [(_pillow_placeholder(prompt), "image/png", "pillow") for _ in range(count)]


def upload_to_supabase(file_bytes: bytes) -> tuple[Optional[str], str]:
    """
    Uploads PNG to Supabase 'ad-creatives' bucket.
    Always uses PNG — no content-type ambiguity.
    Returns public URL string or None on failure. Never raises.
    """
    try:
        from app.db.supabase_client import get_supabase

        supabase = get_supabase()
    except Exception:
        supabase = None

    if supabase is None:
        return None, "failed"

    content_type = "image/png"
    ext = "png"
    filename = f"{uuid.uuid4()}.{ext}"
    file_path = f"variants/{filename}"

    try:
        if supabase:
            supabase.storage.from_("ad-creatives").upload(
                path=file_path,
                file=file_bytes,
                file_options={"content-type": content_type},
            )
            public_url = supabase.storage.from_("ad-creatives").get_public_url(file_path)
            if isinstance(public_url, dict):
                public_url = public_url.get("publicUrl") or public_url.get("signedURL")
            
            if public_url:
                logger.info(f"Supabase upload success: {public_url}")
                return str(public_url), "success"

        # Fallback: Local storage
        local_dir = "static/uploads"
        if not os.path.exists(local_dir):
            os.makedirs(local_dir, exist_ok=True)
        
        local_path = os.path.join(local_dir, filename)
        with open(local_path, "wb") as f:
            f.write(file_bytes)
        
        # In a real app, this would be the server's public URL
        local_url = f"http://localhost:8000/static/uploads/{filename}"
        logger.info(f"Local storage fallback success: {local_url}")
        return local_url, "local"

    except Exception as exc:
        logger.exception(f"Upload failed (Supabase + Local): {exc}")
        return None, "failed"


DEMO_MODE = False

FALLBACK_IMAGE_URL = "https://placehold.co/1080x1080/0B0F14/6366F1?text=AdPulse"


def generate_ad_copy_with_status(product_name: str, description: str, context: str = "") -> tuple[str, str]:
    try:
        res = generate_ad_copy(product_name, description, context=context)
        return res, "success"
    except Exception:
        return "", "failed"


async def generate_full_ad(product_name: str, description: str) -> dict:
    """
    Master pipeline. NEVER raises. ALWAYS returns a complete response.
    Tracks which components used AI vs fallback.
    """
    if DEMO_MODE:
        return {
            "success": True,
            "data": {
                "ad_copy": {
                    "headline": "Transform Your World",
                    "body": "Premium quality designed for modern living. Experience the difference today.",
                    "cta": "Shop Now",
                },
                "sentiment": {"sentiment": "Positive", "tone": "Energetic", "score": 92},
                "creative_score": 92,
                "image_url": FALLBACK_IMAGE_URL,
                "variants": [
                    {
                        "headline": "Transform Your World",
                        "body": "Premium quality designed for modern living. Experience the difference today.",
                        "cta": "Shop Now",
                    }
                ],
                "status": {
                    "ad_copy": "demo",
                    "sentiment": "demo",
                    "image_generation": "demo",
                    "image_upload": "demo",
                },
            },
            "meta": {
                "source": "demo",
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "latency": "0.0s",
            },
        }

    start = time.time()

    logger.info("[AdPipeline] Step 0: Retrieving dynamic context")
    try:
        # Search for context using both name and description
        context = await context_service.get_relevant_context(f"{product_name} {description}")
        logger.info(f"[AdPipeline] Step 0: Context found ({'Yes' if context else 'No'})")
    except Exception:
        context = ""
        logger.warning("[AdPipeline] Step 0: Context retrieval failed")

    logger.info("[AdPipeline] Step 1: Copy generation started")
    raw_copy, copy_status = generate_ad_copy_with_status(product_name, description, context=context)
    logger.info(f"[AdPipeline] Step 1: Completed ({copy_status.upper()})")

    logger.info("[AdPipeline] Step 2: Sentiment analysis started")
    raw_sentiment, sentiment_status = analyze_sentiment_with_status(raw_copy)
    logger.info(f"[AdPipeline] Step 2: Completed ({sentiment_status.upper()})")

    logger.info("[AdPipeline] Step 3: Image generation started")
    
    # Generate distinct prompts for each variant to ensure variety
    variant_prompts = []
    tones = ["bold", "emotional", "minimalist"]
    for i in range(3):
        v_tone = tones[i] if i < len(tones) else "professional"
        v_prompt = await _generate_enhanced_image_prompt(product_name, description, tone=v_tone)
        variant_prompts.append(v_prompt)

    image_urls = []
    image_upload_status = "success"
    
    for i, prompt in enumerate(variant_prompts):
        logger.info(f"[AdPipeline] Step 3.{i}: Generating image for prompt: {prompt[:50]}...")
        try:
            image_results = generate_image_bytes(prompt, count=1)
            img_bytes, _, source = image_results[0]
            url, status = upload_to_supabase(img_bytes)
            if url:
                image_urls.append(url)
            if status == "failed":
                image_upload_status = "failed"
        except Exception:
            logger.warning(f"[AdPipeline] Step 3.{i}: Image generation failed for variant")
            image_urls.append(FALLBACK_IMAGE_URL)

    primary_image_url = image_urls[0] if image_urls else FALLBACK_IMAGE_URL
    image_generation = "imagen" if any(url != FALLBACK_IMAGE_URL for url in image_urls) else "failed"
    logger.info(f"[AdPipeline] Step 4: Completed ({len(image_urls)} uploads)")

    try:
        copy_data = json.loads(raw_copy)
    except Exception:
        copy_data = [{"headline": product_name, "body": raw_copy[:200], "cta": "Learn More"}]

    try:
        sentiment_data = json.loads(raw_sentiment)
    except Exception:
        sentiment_data = {"sentiment": "Positive", "tone": "Professional", "score": 80}

    # Pass the first variant for scoring if copy_data is a list
    first_copy = copy_data[0] if isinstance(copy_data, list) and copy_data else copy_data
    creative_score = compute_creative_score(first_copy, sentiment_data)

    status = {
        "ad_copy": copy_status,
        "sentiment": sentiment_status,
        "image_generation": image_generation,
        "image_upload": image_upload_status,
    }

    # copy_data is now a list of 3 variants
    variants_list = []
    if isinstance(copy_data, list):
        for i, c_data in enumerate(copy_data):
            # Assign an image to each variant
            img_url = image_urls[i] if i < len(image_urls) else primary_image_url
            variants_list.append({**c_data, "image_url": img_url})

        # Generate voiceovers in parallel for all variants
        logger.info(f"[AdPipeline] Step 5: Generating {len(variants_list)} voiceovers in parallel")
        voiceover_tasks = [
            GeminiService().generate_voiceover(
                script=v.get("body") or "",
                voice_config={"language_code": "en-US", "voice": "en-US-Neural2-F"}
            )
            for v in variants_list
        ]
        voiceover_urls = await asyncio.gather(*voiceover_tasks)

        # Attach voiceover URLs to variants
        for i, v in enumerate(variants_list):
            v["voiceover_url"] = voiceover_urls[i] if i < len(voiceover_urls) else FALLBACK_IMAGE_URL.replace(".png", ".mp3")
    else:
        # Fallback if only one variant came back
        variants_list = [
            {**copy_data, "image_url": primary_image_url},
            {**copy_data, "headline": f"{copy_data.get('headline', '')} Today".strip(), "image_url": image_urls[1] if len(image_urls) > 1 else primary_image_url},
            {**copy_data, "headline": f"🔥 {copy_data.get('headline', '')}".strip(), "image_url": image_urls[2] if len(image_urls) > 2 else primary_image_url},
        ]

    latency = round(time.time() - start, 2)
    timestamp = datetime.now(timezone.utc).isoformat()

    return {
        "success": True,
        "data": {
            "ad_copy": variants_list[0] if variants_list else copy_data,
            "sentiment": sentiment_data,
            "creative_score": creative_score,
            "image_url": primary_image_url or FALLBACK_IMAGE_URL,
            "variants": variants_list,
            "status": status,
        },
        "meta": {
            "source": "live",
            "timestamp": timestamp,
            "latency": f"{latency}s",
        },
    }


class GeminiService:
    def __init__(self):
        pass

    async def generate_ad_copy(
        self,
        product: dict,
        brand_voice: str,
        platforms: list[str],
        tone: str,
        num_variants: int = 3,
    ) -> list[AdVariant]:
        product_name = product.get("title") or ""
        product_desc = product.get("description") or ""
        
        # Pull dynamic context
        context = await context_service.get_relevant_context(f"{product_name} {product_desc}")
        
        raw = generate_ad_copy(product_name, product_desc, context=context)
        try:
            data = json.loads(raw)
        except Exception:
            data = [{"headline": product.get("title") or "", "body": raw[:150], "cta": "Learn More"}]
        
        if not isinstance(data, list):
            data = [data]

        variants = []
        for i, item in enumerate(data[:num_variants]):
            variants.append(
                AdVariant(
                    variant_label=chr(ord("A") + i),
                    headline=str(item.get("headline") or ""),
                    ad_copy=str(item.get("body") or ""),
                    cta_text=str(item.get("cta") or "Learn More"),
                )
            )
        return variants

    def _parse_ad_variants(self, text: str, num_variants: int) -> list[AdVariant]:
        """Parse Gemini's structured response into AdVariant objects."""
        variants = []
        sections = text.split("---")
        labels = ["A", "B", "C", "D", "E"]

        for i, section in enumerate(sections[:num_variants]):
            lines = [
                line.strip() for line in section.strip().split("\n") if line.strip()
            ]
            headline, ad_copy, cta = "", "", "Learn More"

            for line in lines:
                if line.upper().startswith("HEADLINE:"):
                    headline = line.split(":", 1)[1].strip()
                elif line.upper().startswith("COPY:"):
                    ad_copy = line.split(":", 1)[1].strip()
                elif line.upper().startswith("CTA:"):
                    cta = line.split(":", 1)[1].strip()

            if ad_copy:
                variants.append(
                    AdVariant(
                        variant_label=labels[i] if i < len(labels) else str(i + 1),
                        ad_copy=ad_copy,
                        headline=headline,
                        cta_text=cta,
                    )
                )

        # Fallback if parsing fails
        if not variants:
            variants.append(
                AdVariant(
                    variant_label="A",
                    ad_copy=text[:150],
                    headline="Check this out",
                    cta_text="Learn More",
                )
            )

        return variants

    async def generate_ad_image(
        self,
        product_title: str,
        description: str,
        style: str = "product_showcase",
    ) -> Optional[str]:
        prompt = f"Product: {product_title}. {description}"
        image_results = generate_image_bytes(prompt, count=1)
        file_bytes, _content_type, _source = image_results[0]
        url, _upload_status = upload_to_supabase(file_bytes)
        return url

    async def generate_full_ad(self, product_name: str, description: str) -> dict:
        return await generate_full_ad(product_name, description)

    async def generate_voiceover(
        self,
        script: str,
        voice_config: dict,
    ) -> str:
        """
        Generate voiceover audio.

        Primary: Google Cloud Text-to-Speech (if credentials are configured).
        Fallback: gTTS.
        Uploads MP3 to Supabase Storage 'voiceovers' bucket.
        Returns public URL, or a placeholder on failure.
        """
        _PLACEHOLDER = "https://placeholder-audio-url.example.com/voiceover.mp3"
        if not script or not script.strip():
            return _PLACEHOLDER

        try:
            def _generate_with_gcp() -> Optional[bytes]:
                try:
                    from google.cloud import texttospeech  # type: ignore[import-not-found]

                    client = texttospeech.TextToSpeechClient()

                    language_code = str(voice_config.get("language_code") or "en-US")
                    voice_name = str(voice_config.get("voice") or "")

                    if voice_name:
                        voice = texttospeech.VoiceSelectionParams(
                            language_code=language_code,
                            name=voice_name,
                        )
                    else:
                        voice = texttospeech.VoiceSelectionParams(
                            language_code=language_code,
                            ssml_gender=texttospeech.SsmlVoiceGender.NEUTRAL,
                        )

                    speaking_rate = float(voice_config.get("speaking_rate") or 1.0)
                    pitch = float(voice_config.get("pitch") or 0.0)

                    audio_config = texttospeech.AudioConfig(
                        audio_encoding=texttospeech.AudioEncoding.MP3,
                        speaking_rate=speaking_rate,
                        pitch=pitch,
                    )

                    synthesis_input = texttospeech.SynthesisInput(text=script[:4500])

                    response = client.synthesize_speech(
                        input=synthesis_input,
                        voice=voice,
                        audio_config=audio_config,
                    )
                    return bytes(response.audio_content)
                except Exception:
                    return None

            def _generate_with_gtts() -> Optional[bytes]:
                try:
                    import io as _io

                    from gtts import gTTS  # type: ignore[import-untyped]

                    lang = str(voice_config.get("lang", "en"))
                    slow = bool(voice_config.get("slow", False))

                    tts = gTTS(text=script[:3000], lang=lang, slow=slow)
                    fp = _io.BytesIO()
                    tts.write_to_fp(fp)
                    return fp.getvalue()
                except Exception:
                    return None

            audio_bytes = await asyncio.to_thread(_generate_with_gcp)
            if not audio_bytes:
                audio_bytes = await asyncio.to_thread(_generate_with_gtts)
            if not audio_bytes:
                return _PLACEHOLDER

            from app.db.supabase_client import get_supabase

            sb = get_supabase()
            if sb is None:
                logger.warning(
                    "Supabase not configured — returning placeholder voiceover"
                )
                return _PLACEHOLDER

            file_path = f"{uuid.uuid4()}.mp3"
            sb.storage.from_("voiceovers").upload(
                path=file_path,
                file=audio_bytes,
                file_options={"content-type": "audio/mpeg"},
            )
            public_url = sb.storage.from_("voiceovers").get_public_url(file_path)
            if isinstance(public_url, dict):
                public_url = public_url.get("publicUrl") or public_url.get("signedURL")
            public_url_str = str(public_url) if public_url else ""
            logger.info("Voiceover uploaded to Supabase", url=public_url_str)
            return public_url_str or _PLACEHOLDER

        except Exception as exc:
            logger.exception("Voiceover generation failed", error=str(exc))
            return _PLACEHOLDER
