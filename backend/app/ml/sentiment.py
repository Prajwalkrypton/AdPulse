"""
Sentiment analysis for engagement comments.

MVP: Uses Groq LLM for fast inference.
Phase 3: Replace with fine-tuned BERT model via HuggingFace Transformers.
"""
from app.services.groq_service import GroqService
import structlog

logger = structlog.get_logger()

_groq = GroqService()


def analyze_sentiment(text: str) -> float:
    """
    Analyze sentiment of a text string.
    Returns score from -1.0 (very negative) to 1.0 (very positive).
    MVP uses Groq for inference; Phase 3 replaces with BERT.
    """
    if not text or len(text.strip()) < 3:
        return 0.0
    return _groq.analyze_sentiment(text)


def batch_analyze(texts: list[str]) -> list[float]:
    """Analyze sentiment for a batch of texts."""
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

    def predict(self, text: str) -> float:
        if self.pipeline is None:
            return analyze_sentiment(text)  # fallback to Groq
        result = self.pipeline(text[:512])[0]
        label = result["label"]
        score = result["score"]
        return score if label == "POSITIVE" else -score
