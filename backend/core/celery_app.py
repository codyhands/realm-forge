from celery import Celery
from core.config import settings

# Celery runs AI generation jobs in the background via Redis.
# User gets immediate response while AI works asynchronously.
celery_app = Celery(
    "realmforge",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["agents.pipeline", "image.comfyui_client"]
)
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_time_limit=600,
    task_soft_time_limit=540,
    task_track_started=True,
)