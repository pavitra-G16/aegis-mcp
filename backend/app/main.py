import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.core.config import get_settings
from app.core.logging import configure_logging
from app.db.session import init_db
from app.services.scheduler import scheduler_loop

settings = get_settings()
configure_logging(
    level=settings.log_level,
    secrets_to_redact=[
        settings.llm_api_key,
        settings.reviewer_llm_api_key,
        settings.aegis_admin_token,
    ],
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    stop_event = asyncio.Event()
    scheduler_task: asyncio.Task | None = None
    if settings.scheduler_enabled:
        scheduler_task = asyncio.create_task(scheduler_loop(stop_event))
    logger.info(
        "AegisMCP started (env=%s, mode=%s)",
        settings.app_env,
        "live" if settings.is_live_llm_configured else "demo",
    )
    try:
        yield
    finally:
        stop_event.set()
        if scheduler_task:
            scheduler_task.cancel()
            try:
                await scheduler_task
            except asyncio.CancelledError:
                pass


app = FastAPI(
    title="AegisMCP API",
    description="Autonomous AI Agent Orchestration with HITL Governance, QA Gates, & Live MCP Tooling",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(router)
