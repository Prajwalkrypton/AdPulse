"""
Kafka consumer: engagement.raw → engagement.processed
Reads raw engagement events (likes, comments, shares, impressions),
normalizes them, and writes to the engagements table in Supabase.

Run standalone:
    python -m app.workers.engagement_consumer
"""
import json
import signal
import logging
from datetime import datetime, timezone
from kafka import KafkaConsumer

from app.config import settings
from app.db.supabase_client import supabase

logger = logging.getLogger(__name__)

TOPICS = ["engagement.raw"]
_running = True


def _handle_signal(sig, frame):
    global _running
    logger.info("Shutting down engagement consumer…")
    _running = False


def _normalize(raw: dict) -> dict | None:
    """Map raw platform payload to the engagements table schema."""
    try:
        return {
            "post_id": raw["post_id"],
            "metric_type": raw.get("metric_type", "impression"),
            "value": int(raw.get("value", 0)),
            "platform": raw.get("platform", "unknown"),
            "recorded_at": raw.get("timestamp", datetime.now(timezone.utc).isoformat()),
        }
    except (KeyError, ValueError) as exc:
        logger.warning("Cannot normalize engagement event: %s — %s", raw, exc)
        return None


def run():
    if not settings.kafka_enabled:
        logger.info("Kafka disabled — engagement consumer not starting")
        return

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    consumer = KafkaConsumer(
        *TOPICS,
        bootstrap_servers=settings.kafka_bootstrap_servers,
        group_id="engagement-processor",
        value_deserializer=lambda v: json.loads(v.decode("utf-8")),
        auto_offset_reset="earliest",
        enable_auto_commit=True,
    )
    logger.info("Engagement consumer started on %s", settings.kafka_bootstrap_servers)

    try:
        while _running:
            records = consumer.poll(timeout_ms=1000)
            for messages in records.values():
                for msg in messages:
                    try:
                        normalized = _normalize(msg.value)
                        if normalized and supabase:
                            supabase.table("engagements").insert(normalized).execute()
                            logger.debug("Wrote engagement: %s", normalized)
                    except Exception as exc:
                        logger.error("Failed to process engagement message: %s", exc)
    finally:
        consumer.close()
        logger.info("Engagement consumer closed")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    run()
