"""
Sentiment analysis for engagement comments.

MVP: Uses Groq LLM for fast inference.
Returns: {"sentiment": "positive"|"neutral"|"negative", "confidence": float}
Phase 3: Replace with fine-tuned BERT model via HuggingFace Transformers.
"""

import structlog

from app.services.groq_service import GroqService

logger = structlog.get_logger()

_groq = GroqService()

_NEUTRAL_DEFAULT = {"sentiment": "neutral", "confidence": 0.5}


def analyze_sentiment(text: str) -> dict:
    """
    Analyze sentiment of a text string.
    Returns {"sentiment": "positive"|"neutral"|"negative", "confidence": float}
    MVP uses Groq LLM; Phase 3 replaces with BERT.
    """
    if not text or len(text.strip()) < 3:
        return _NEUTRAL_DEFAULT
    try:
        return _groq.analyze_sentiment(text)
    except Exception:
        return _NEUTRAL_DEFAULT


def batch_analyze(texts: list[str]) -> list[dict]:
    """Analyze sentiment for a batch of texts. Returns list of sentiment dicts."""
    return [analyze_sentiment(t) for t in texts]


class BERTSentimentModel:
    """Phase 3: HuggingFace BERT-based sentiment model."""

    def __init__(self):
        self.pipeline = None

    def load(self):
        """Load the sentiment analysis pipeline from HuggingFace."""
        # from transformers import pipeline
        # self.pipeline = pipeline(
        #     "sentiment-analysis",
        #     model="distilbert-base-uncased-finetuned-sst-2-english"
        # )
        pass

    def predict(self, text: str) -> dict:
        """Returns {"sentiment": str, "confidence": float}"""
        if self.pipeline is None:
            return analyze_sentiment(text)  # fallback to Groq
        result = self.pipeline(text[:512])[0]
        label: str = result["label"]
        score: float = result["score"]
        sentiment = "positive" if label == "POSITIVE" else "negative"
        return {"sentiment": sentiment, "confidence": round(score, 3)}
