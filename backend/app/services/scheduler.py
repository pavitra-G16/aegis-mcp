import asyncio
import logging
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models.entities import AgentRun, ScheduledJob
from app.services.agent_engine import execute_agent_run

logger = logging.getLogger(__name__)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


async def run_scheduled_job_once(db: Session, job: ScheduledJob) -> AgentRun:
    """Execute a single scheduled job with duplicate-execution lock and retry tracking."""
    if job.is_running:
        raise RuntimeError(f"Job '{job.name}' is already running.")

    job.is_running = True
    db.commit()
    try:
        settings = get_settings()
        agent_run = AgentRun(
            objective=job.objective,
            max_iterations=settings.agent_max_iterations,
            scheduled_job_id=job.id,
        )
        db.add(agent_run)
        db.commit()
        db.refresh(agent_run)

        completed_run = await execute_agent_run(db, agent_run)
        now = _utcnow()
        job.last_run_at = now
        job.next_run_at = now + timedelta(seconds=job.interval_seconds)
        job.last_run_id = completed_run.id
        job.run_count += 1

        if completed_run.status == "failed":
            job.retry_count += 1
            job.last_error = completed_run.error_message
            if job.retry_count > job.max_retries:
                job.status = "paused"
        else:
            job.retry_count = 0
            job.last_error = None

        db.commit()
        return completed_run
    except Exception as exc:
        now = _utcnow()
        job.retry_count += 1
        job.last_error = str(exc)
        job.next_run_at = now + timedelta(seconds=min(60, job.interval_seconds))
        if job.retry_count > job.max_retries:
            job.status = "paused"
        db.commit()
        raise
    finally:
        job.is_running = False
        db.commit()


async def scheduler_loop(stop_event: asyncio.Event) -> None:
    """Background loop polling due active ScheduledJobs."""
    settings = get_settings()
    logger.info("Scheduler loop started (poll=%ds)", settings.scheduler_poll_seconds)
    while not stop_event.is_set():
        try:
            db = SessionLocal()
            try:
                now = _utcnow()
                active_jobs = (
                    db.query(ScheduledJob)
                    .filter(ScheduledJob.status == "active", ScheduledJob.is_running.is_(False))
                    .all()
                )
                for job in active_jobs:
                    due_at = _as_utc(job.next_run_at)
                    if due_at is None or due_at <= now:
                        try:
                            await run_scheduled_job_once(db, job)
                        except Exception as exc:
                            logger.error("Scheduled job %s failed: %s", job.id, exc)
            finally:
                db.close()
        except Exception as exc:
            logger.error("Scheduler poll error: %s", exc)

        try:
            await asyncio.wait_for(stop_event.wait(), timeout=settings.scheduler_poll_seconds)
        except asyncio.TimeoutError:
            pass
