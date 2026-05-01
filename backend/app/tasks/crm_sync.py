"""Celery tasks for HubSpot CRM synchronization."""
from app.celery_app import celery_app
from app.db.supabase_client import supabase
import structlog

logger = structlog.get_logger()


@celery_app.task(bind=True, max_retries=3)
def sync_store_to_hubspot(self, store_id: str):
    """Push all unsynced leads for a store to HubSpot."""
    import asyncio
    from app.services.hubspot_service import HubSpotService
    try:
        hs = HubSpotService()
        result = asyncio.run(hs.sync_contacts(store_id))
        logger.info("HubSpot sync complete", store_id=store_id, result=result)
        return result
    except Exception as exc:
        logger.error("HubSpot sync failed", store_id=store_id, error=str(exc))
        raise self.retry(exc=exc)
