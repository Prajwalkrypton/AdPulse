"""Groq LLM service for fast real-time inference."""

from typing import Any, cast

import structlog
from groq import Groq

from app.config import settings

logger = structlog.get_logger()


class GroqService:
    def __init__(self):
        self.client = Groq(api_key=settings.groq_api_key)
        # Allow model to be configured via environment (backend/.env GROQ_MODEL)
        self.model = (
            getattr(settings, "groq_model", "llama-3.3-70b-versatile")
            or "llama-3.3-70b-versatile"
        )

    def quick_analysis(self, text: str, context: str = "") -> str:
        """Fast text analysis — sentiment, summary, key themes."""
        prompt = f"{context}\n\nAnalyze: {text}" if context else f"Analyze: {text}"
        response = self.client.chat.completions.create(
            model=self.model,
            messages=cast(Any, [{"role": "user", "content": prompt}]),
            max_tokens=300,
        )
        return response.choices[0].message.content or ""

    def chat_response(self, messages: list[dict]) -> str:
        """General-purpose chat response via Groq."""
        response = self.client.chat.completions.create(
            model=self.model,
            messages=cast(Any, messages),
            max_tokens=500,
        )
        return response.choices[0].message.content or ""

    def analyze_sentiment(self, text: str) -> dict:
        """
        Analyze sentiment of text via Groq LLM.
        Returns {"sentiment": "positive"|"neutral"|"negative", "confidence": float}
        """
        import json as _json

        prompt = (
            "Analyze the sentiment of the following text.\n"
            "Reply with ONLY a valid JSON object on a single line, like:\n"
            '{"sentiment": "positive", "confidence": 0.87}\n'
            "sentiment must be one of: positive, neutral, negative\n"
            "confidence must be a float 0.0-1.0\n\n"
            f"Text: {text[:500]}"
        )
        try:
            result = self.client.chat.completions.create(
                model=self.model,
                messages=cast(Any, [{"role": "user", "content": prompt}]),
                max_tokens=60,
            )
            raw = (result.choices[0].message.content or "{}").strip()
            # Strip any markdown code fences if present
            if raw.startswith("```"):
                raw = raw.split("```")[1].strip()
                if raw.startswith("json"):
                    raw = raw[4:].strip()
            parsed = _json.loads(raw)
            sentiment = parsed.get("sentiment", "neutral")
            if sentiment not in ("positive", "neutral", "negative"):
                sentiment = "neutral"
            confidence = float(parsed.get("confidence", 0.5))
            confidence = max(0.0, min(1.0, confidence))
            return {"sentiment": sentiment, "confidence": round(confidence, 3)}
        except Exception:
            return {"sentiment": "neutral", "confidence": 0.5}
