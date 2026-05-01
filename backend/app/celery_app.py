from celery import Celery
from app.config import settings

celery_app = Celery(
    "adpulse",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=[
        "app.tasks.ad_generation",
        "app.tasks.engagement_sync",
        "app.tasks.crm_sync",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    # Beat schedule for periodic tasks
    beat_schedule={
        "sync-engagement-every-hour": {
            "task": "app.tasks.engagement_sync.sync_all_accounts",
            "schedule": 3600.0,  # every hour
        },
        "refresh-recommendations-daily": {
            "task": "app.tasks.engagement_sync.refresh_recommendations",
            "schedule": 86400.0,  # every 24 hours
        },
    },
)
