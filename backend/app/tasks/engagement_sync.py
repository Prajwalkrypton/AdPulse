"""Celery tasks for engagement data sync and recommendation refresh."""

import structlog

from app.celery_app import celery_app
from app.db.supabase_client import supabase

logger = structlog.get_logger()


@celery_app.task
def sync_all_accounts():
    """
    Hourly task: sync engagement metrics for all active social accounts.
    Produces events to Kafka engagement.raw topic.
    """
    if supabase is None:
        logger.warning("Supabase not configured — skipping engagement sync")
        return {"queued": 0}

    accounts_result = (
        supabase.table("social_accounts")
        .select("id, platform, user_id, store_id")
        .eq("is_active", True)
        .execute()
    )
    accounts = accounts_result.data or []
    logger.info("Starting engagement sync", account_count=len(accounts))

    for account in accounts:
        try:
            sync_single_account.delay(account["id"])  # type: ignore[attr-defined]
        except Exception as e:
            logger.error(
                "Failed to queue account sync", account_id=account["id"], error=str(e)
            )

    return {"queued": len(accounts)}


@celery_app.task(bind=True, max_retries=2)
def sync_single_account(self, account_id: str):
    """Sync engagement data for a single social account."""
    try:
        logger.info("Syncing account", account_id=account_id)
        if supabase is None:
            logger.warning(
                "Supabase not configured — skipping account sync", account_id=account_id
            )
            return
        # TODO (Phase 5): Fetch metrics from platform APIs, store in engagements table
        supabase.table("social_accounts").update({"last_sync_at": "now()"}).eq(
            "id", account_id
        ).execute()
    except Exception as exc:
        raise self.retry(exc=exc)


@celery_app.task
def refresh_recommendations():
    """
    Daily task: regenerate ML recommendations for all active stores.
    """
    if supabase is None:
        logger.warning("Supabase not configured — skipping recommendation refresh")
        return {"queued": 0}

    stores_result = supabase.table("stores").select("id").execute()
    stores = stores_result.data or []
    logger.info("Refreshing recommendations", store_count=len(stores))

    for store in stores:
        try:
            refresh_store_recommendations.delay(store["id"])  # type: ignore[attr-defined]
        except Exception as e:
            logger.error(
                "Failed to queue recommendations", store_id=store["id"], error=str(e)
            )

    return {"queued": len(stores)}


@celery_app.task
def refresh_store_recommendations(store_id: str):
    """Generate fresh ML recommendations for a single store."""
    import asyncio

    from app.ml.recommender import generate_recommendations

    asyncio.run(generate_recommendations(store_id))
    logger.info("Recommendations refreshed", store_id=store_id)
