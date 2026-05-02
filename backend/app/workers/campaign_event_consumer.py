"""
Kafka consumer: campaign.events
Listens for campaign state-change events (created, activated, paused, completed)
and writes pipeline_events records for the AdPulse dashboard.

Run standalone:
    python -m app.workers.campaign_event_consumer
"""
import json
import signal
import logging
from datetime import datetime, timezone
from kafka import KafkaConsumer

from app.config import settings
from app.db.supabase_client import supabase

logger = logging.getLogger(__name__)

TOPICS = ["campaign.events"]
_running = True


def _handle_signal(sig, frame):
    global _running
    logger.info("Shutting down campaign event consumer…")
    _running = False


def _process(event: dict):
    """Write a pipeline_event row for every campaign state change."""
    if not supabase:
        return
    supabase.table("pipeline_events").insert({
        "event_type": "campaign_event",
        "status": "success",
        "payload": event,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }).execute()


def run():
    if not settings.kafka_enabled:
        logger.info("Kafka disabled — campaign event consumer not starting")
        return

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    consumer = KafkaConsumer(
        *TOPICS,
        bootstrap_servers=settings.kafka_bootstrap_servers,
        group_id="campaign-event-processor",
        value_deserializer=lambda v: json.loads(v.decode("utf-8")),
        auto_offset_reset="earliest",
        enable_auto_commit=True,
    )
    logger.info("Campaign event consumer started")

    try:
        while _running:
            records = consumer.poll(timeout_ms=1000)
            for messages in records.values():
                for msg in messages:
                    try:
                        _process(msg.value)
                        logger.info("Processed campaign event: %s", msg.value.get("event_type"))
                    except Exception as exc:
                        logger.error("Failed to process campaign event: %s", exc)
    finally:
        consumer.close()
        logger.info("Campaign event consumer closed")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    run()
