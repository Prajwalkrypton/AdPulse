"""
Kafka consumer: crm.sync
Processes CRM sync events — when a lead is created or updated in AdPulse,
this consumer pushes the change to HubSpot in near-real-time.

Run standalone:
    python -m app.workers.crm_sync_consumer
"""
import json
import signal
import logging
import asyncio
from kafka import KafkaConsumer

from app.config import settings

logger = logging.getLogger(__name__)

TOPICS = ["crm.sync"]
_running = True


def _handle_signal(sig, frame):
    global _running
    logger.info("Shutting down CRM sync consumer…")
    _running = False


async def _push_to_hubspot(lead: dict):
    from app.services.hubspot_service import HubSpotService
    hs = HubSpotService()
    try:
        await hs.upsert_contact(lead)
        logger.info("Pushed lead %s to HubSpot", lead.get("id"))
    except Exception as exc:
        logger.error("HubSpot push failed for lead %s: %s", lead.get("id"), exc)


def _process(event: dict):
    lead = event.get("lead")
    if not lead:
        return
    action = event.get("action", "upsert")
    logger.info("CRM sync: action=%s lead_id=%s", action, lead.get("id"))
    if action in ("upsert", "create", "update"):
        asyncio.run(_push_to_hubspot(lead))


def run():
    if not settings.kafka_enabled:
        logger.info("Kafka disabled — CRM sync consumer not starting")
        return

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    consumer = KafkaConsumer(
        *TOPICS,
        bootstrap_servers=settings.kafka_bootstrap_servers,
        group_id="crm-sync-processor",
        value_deserializer=lambda v: json.loads(v.decode("utf-8")),
        auto_offset_reset="earliest",
        enable_auto_commit=True,
    )
    logger.info("CRM sync consumer started")

    try:
        while _running:
            records = consumer.poll(timeout_ms=1000)
            for messages in records.values():
                for msg in messages:
                    try:
                        _process(msg.value)
                    except Exception as exc:
                        logger.error("Failed to process CRM sync event: %s", exc)
    finally:
        consumer.close()
        logger.info("CRM sync consumer closed")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    run()
