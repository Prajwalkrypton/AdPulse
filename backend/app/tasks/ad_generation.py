"""Celery tasks for async ad generation."""

import structlog

from app.celery_app import celery_app
from app.db.supabase_client import supabase

logger = structlog.get_logger()


@celery_app.task(bind=True, max_retries=3, default_retry_delay=30)
def generate_ad_variants_task(self, campaign_id: str, product_id: str, config: dict):
    """
    Async Celery task for ad generation.
    Called when ad generation is queued via Kafka or direct API.
    """
    if supabase is None:
        logger.error("Supabase not configured")
        raise RuntimeError("Supabase not configured")

    try:
        logger.info("Ad generation task started", campaign_id=campaign_id)

        # Log pipeline event
        supabase.table("pipeline_events").insert(
            {
                "event_type": "ad.generation",
                "status": "processing",
                "payload": {"campaign_id": campaign_id, "product_id": product_id},
            }
        ).execute()

        # Ad generation is handled synchronously in the router for MVP
        # In production: offload to this Celery task via Kafka

        supabase.table("pipeline_events").update({"status": "completed"}).eq(
            "event_type", "ad.generation"
        ).execute()

        logger.info("Ad generation task completed", campaign_id=campaign_id)
        return {"status": "completed", "campaign_id": campaign_id}

    except Exception as exc:
        logger.error("Ad generation task failed", error=str(exc))
        supabase.table("pipeline_events").insert(
            {
                "event_type": "ad.generation",
                "status": "failed",
                "error_message": str(exc),
                "payload": {"campaign_id": campaign_id},
            }
        ).execute()
        raise self.retry(exc=exc)
