"""Groq LLM service for fast real-time inference."""
from groq import Groq
from app.config import settings
import structlog

logger = structlog.get_logger()


class GroqService:
    def __init__(self):
        self.client = Groq(api_key=settings.groq_api_key)
        # Allow model to be configured via environment (backend/.env GROQ_MODEL)
        self.model = getattr(settings, "groq_model", "llama-3.3-70b-versatile") or "llama-3.3-70b-versatile"

    def quick_analysis(self, text: str, context: str = "") -> str:
        """Fast text analysis — sentiment, summary, key themes."""
        prompt = f"{context}\n\nAnalyze: {text}" if context else f"Analyze: {text}"
        response = self.client.chat.completions.create(
            model=self.model,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=300,
        )
        return response.choices[0].message.content or ""

    def chat_response(self, messages: list[dict]) -> str:
        """General-purpose chat response via Groq."""
        response = self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            max_tokens=500,
        )
        return response.choices[0].message.content or ""

    def analyze_sentiment(self, text: str) -> float:
        """
        Return a sentiment score between -1.0 (negative) and 1.0 (positive).
        Used for engagement comment analysis.
        """
        prompt = f"""Rate the sentiment of this text from -1.0 (very negative) to 1.0 (very positive).
Return ONLY a number, nothing else.

Text: {text[:500]}"""
        try:
            result = self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": prompt}],
                max_tokens=10,
            )
            return float(result.choices[0].message.content or "0")
        except (ValueError, Exception):
            return 0.0
