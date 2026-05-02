"""
Kafka consumer: ad.generation
Listens for ad generation requests queued via Kafka and processes them
asynchronously with Gemini, writing variants to campaign_variants.

Run standalone:
    python -m app.workers.ad_generation_consumer
"""
import json
import signal
import logging
import asyncio
from kafka import KafkaConsumer

from app.config import settings
from app.db.supabase_client import supabase

logger = logging.getLogger(__name__)

TOPICS = ["ad.generation"]
_running = True


def _handle_signal(sig, frame):
    global _running
    logger.info("Shutting down ad generation consumer…")
    _running = False


async def _generate(request: dict):
    """Run Gemini ad generation and persist variants."""
    from app.services.gemini_service import GeminiService
    gemini = GeminiService()

    product_id = request.get("product_id")
    campaign_id = request.get("campaign_id")
    if not product_id or not supabase:
        return

    product_result = supabase.table("products").select("*").eq("id", product_id).single().execute()
    if not product_result.data:
        logger.warning("Product %s not found for ad generation", product_id)
        return

    product = product_result.data
    variants = await gemini.generate_ad_copy(
        product=product,
        brand_voice=request.get("brand_voice", ""),
        platforms=request.get("platforms", ["instagram"]),
        tone=request.get("tone", "professional"),
        num_variants=request.get("num_variants", 3),
    )

    rows = [
        {
            "campaign_id": campaign_id,
            "variant_label": v.get("variant_label", "A"),
            "ad_copy": v.get("ad_copy", ""),
            "headline": v.get("headline", ""),
            "cta_text": v.get("cta_text", "Learn More"),
            "platform": v.get("platform", "instagram"),
        }
        for v in variants
    ]
    supabase.table("campaign_variants").insert(rows).execute()
    logger.info("Generated %d variants for campaign %s", len(rows), campaign_id)


def run():
    if not settings.kafka_enabled:
        logger.info("Kafka disabled — ad generation consumer not starting")
        return

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    consumer = KafkaConsumer(
        *TOPICS,
        bootstrap_servers=settings.kafka_bootstrap_servers,
        group_id="ad-generation-processor",
        value_deserializer=lambda v: json.loads(v.decode("utf-8")),
        auto_offset_reset="earliest",
        enable_auto_commit=True,
    )
    logger.info("Ad generation consumer started")

    loop = asyncio.new_event_loop()
    try:
        while _running:
            records = consumer.poll(timeout_ms=1000)
            for messages in records.values():
                for msg in messages:
                    try:
                        loop.run_until_complete(_generate(msg.value))
                    except Exception as exc:
                        logger.error("Failed to process ad generation request: %s", exc)
    finally:
        loop.close()
        consumer.close()
        logger.info("Ad generation consumer closed")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    run()
