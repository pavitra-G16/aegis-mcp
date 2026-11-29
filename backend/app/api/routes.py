import json
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import enforce_rate_limit, verify_admin_token
from app.db.session import get_db
from app.models.entities import AgentRun, ApprovalRequest, AuditLog, ScheduledJob
from app.schemas.contracts import (
    AgentOutput,
    ApprovalDecisionRequest,
    ApprovalOut,
    RunCreateRequest,
    RunOut,
    ScheduledJobCreateRequest,
    ScheduledJobOut,
    TraceOut,
)
from app.services.agent_engine import execute_agent_run, process_approval_decision
from app.services.mcp_client import list_mcp_tools
from app.services.scheduler import run_scheduled_job_once
from app.tools.registry import BUILTIN_TOOLS

router = APIRouter()


def _serialize_run(run: AgentRun) -> RunOut:
    final_output = None
    if run.final_output_json:
        try:
            final_output = AgentOutput.model_validate_json(run.final_output_json)
        except Exception:
            final_output = None

    traces = [
        TraceOut(
            id=t.id,
            step_number=t.step_number,
            phase=t.phase,
            tool_name=t.tool_name,
            tool_source=t.tool_source,
            summary=t.summary,
            payload=json.loads(t.payload_json) if t.payload_json else None,
            latency_ms=t.latency_ms,
            created_at=t.created_at,
        )
        for t in sorted(run.traces, key=lambda x: x.step_number)
    ]

    approvals = [
        ApprovalOut(
            id=a.id,
            run_id=a.run_id,
            tool_name=a.tool_name,
            tool_source=a.tool_source,
            action_summary=a.action_summary,
            arguments=json.loads(a.arguments_json),
            risk_level=a.risk_level,
            status=a.status,
            reviewer_note=a.reviewer_note,
            decided_by=a.decided_by,
            created_at=a.created_at,
            decided_at=a.decided_at,
        )
        for a in run.approvals
    ]

    return RunOut(
        id=run.id,
        objective=run.objective,
        status=run.status,
        mode=run.mode,
        model_name=run.model_name,
        iteration_count=run.iteration_count,
        max_iterations=run.max_iterations,
        final_output=final_output,
        error_message=run.error_message,
        reviewer_status=run.reviewer_status,
        reviewer_score=run.reviewer_score,
        reviewer_feedback=run.reviewer_feedback,
        reviewer_mode=run.reviewer_mode,
        qa_attempts=run.qa_attempts,
        scheduled_job_id=run.scheduled_job_id,
        created_at=run.created_at,
        updated_at=run.updated_at,
        completed_at=run.completed_at,
        traces=traces,
        approvals=approvals,
    )


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    settings = get_settings()
    return {
        "status": "healthy",
        "service": settings.app_name,
        "environment": settings.app_env,
        "mode": "live" if settings.is_live_llm_configured else "demo",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/api/system/status")
async def system_status(db: Session = Depends(get_db)):
    settings = get_settings()
    mcp_info = await list_mcp_tools()
    total_runs = db.query(AgentRun).count()
    pending_approvals = db.query(ApprovalRequest).filter(ApprovalRequest.status == "pending").count()
    active_jobs = db.query(ScheduledJob).filter(ScheduledJob.status == "active").count()

    return {
        "app_name": settings.app_name,
        "environment": settings.app_env,
        "llm_mode": "live" if settings.is_live_llm_configured else "demo",
        "llm_provider": settings.llm_provider if settings.is_live_llm_configured else "demo",
        "llm_model": settings.llm_model if settings.is_live_llm_configured else "deterministic-demo-planner",
        "reviewer_mode": "live_llm" if (settings.reviewer_llm_api_key and settings.reviewer_llm_model) else "deterministic_qa",
        "mcp_connected": mcp_info.get("connected", False),
        "mcp_transport": mcp_info.get("transport"),
        "mcp_tool_count": len(mcp_info.get("tools", [])),
        "builtin_tool_count": len(BUILTIN_TOOLS),
        "total_runs": total_runs,
        "pending_approvals": pending_approvals,
        "active_jobs": active_jobs,
        "scheduler_enabled": settings.scheduler_enabled,
        "auth_required": bool(settings.aegis_admin_token.strip()),
    }


@router.get("/api/tools")
async def list_all_tools():
    builtins = [
        {
            "name": t.name,
            "description": t.description,
            "source": "builtin",
            "input_schema": t.input_schema,
            "requires_approval": t.requires_approval,
            "risk_level": t.risk_level,
        }
        for t in BUILTIN_TOOLS.values()
    ]
    mcp_info = await list_mcp_tools()
    return {
        "builtin_tools": builtins,
        "mcp_server": mcp_info,
    }


@router.get("/api/mcp/status")
async def mcp_status():
    return await list_mcp_tools()


@router.post("/api/runs", response_model=RunOut, dependencies=[Depends(enforce_rate_limit), Depends(verify_admin_token)])
async def create_and_execute_run(payload: RunCreateRequest, db: Session = Depends(get_db)):
    settings = get_settings()
    run = AgentRun(
        objective=payload.objective.strip(),
        max_iterations=payload.max_iterations or settings.agent_max_iterations,
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    completed = await execute_agent_run(db, run)
    db.refresh(completed)
    return _serialize_run(completed)


@router.get("/api/runs", response_model=list[RunOut])
def list_runs(limit: int = Query(default=25, ge=1, le=100), db: Session = Depends(get_db)):
    runs = db.query(AgentRun).order_by(AgentRun.created_at.desc()).limit(limit).all()
    return [_serialize_run(r) for r in runs]


@router.get("/api/runs/{run_id}", response_model=RunOut)
def get_run(run_id: str, db: Session = Depends(get_db)):
    run = db.query(AgentRun).filter(AgentRun.id == run_id).first()
    if run is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Run not found.")
    return _serialize_run(run)


@router.get("/api/approvals", response_model=list[ApprovalOut])
def list_approvals(
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    query = db.query(ApprovalRequest).order_by(ApprovalRequest.created_at.desc())
    if status_filter:
        query = query.filter(ApprovalRequest.status == status_filter)
    rows = query.limit(50).all()
    return [
        ApprovalOut(
            id=a.id,
            run_id=a.run_id,
            tool_name=a.tool_name,
            tool_source=a.tool_source,
            action_summary=a.action_summary,
            arguments=json.loads(a.arguments_json),
            risk_level=a.risk_level,
            status=a.status,
            reviewer_note=a.reviewer_note,
            decided_by=a.decided_by,
            created_at=a.created_at,
            decided_at=a.decided_at,
        )
        for a in rows
    ]


@router.post("/api/approvals/{approval_id}/decide", response_model=RunOut, dependencies=[Depends(verify_admin_token)])
async def decide_approval(
    approval_id: str,
    payload: ApprovalDecisionRequest,
    db: Session = Depends(get_db),
):
    approval = db.query(ApprovalRequest).filter(ApprovalRequest.id == approval_id).first()
    if approval is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval request not found.")
    try:
        updated_run = await process_approval_decision(
            db=db,
            approval=approval,
            decision=payload.decision,
            note=payload.note,
            decided_by=payload.decided_by,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    db.refresh(updated_run)
    return _serialize_run(updated_run)


@router.get("/api/jobs", response_model=list[ScheduledJobOut])
def list_jobs(db: Session = Depends(get_db)):
    return db.query(ScheduledJob).order_by(ScheduledJob.created_at.desc()).all()


@router.post("/api/jobs", response_model=ScheduledJobOut, dependencies=[Depends(verify_admin_token)])
def create_job(payload: ScheduledJobCreateRequest, db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    job = ScheduledJob(
        name=payload.name.strip(),
        objective=payload.objective.strip(),
        interval_seconds=payload.interval_seconds,
        cron_label=payload.cron_label,
        max_retries=payload.max_retries,
        status="active",
        next_run_at=now + timedelta(seconds=payload.interval_seconds),
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


@router.post("/api/jobs/{job_id}/trigger", response_model=RunOut, dependencies=[Depends(verify_admin_token)])
async def trigger_job_now(job_id: str, db: Session = Depends(get_db)):
    job = db.query(ScheduledJob).filter(ScheduledJob.id == job_id).first()
    if job is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheduled job not found.")
    if job.status == "cancelled":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Cannot trigger a cancelled job.")
    try:
        run = await run_scheduled_job_once(db, job)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    db.refresh(run)
    return _serialize_run(run)


@router.post("/api/jobs/{job_id}/{action}", response_model=ScheduledJobOut, dependencies=[Depends(verify_admin_token)])
def update_job_state(job_id: str, action: str, db: Session = Depends(get_db)):
    if action not in ("pause", "resume", "cancel"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported job action.")
    job = db.query(ScheduledJob).filter(ScheduledJob.id == job_id).first()
    if job is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheduled job not found.")
    if action == "pause":
        job.status = "paused"
    elif action == "resume":
        job.status = "active"
        job.retry_count = 0
        job.next_run_at = datetime.now(timezone.utc) + timedelta(seconds=job.interval_seconds)
    else:
        job.status = "cancelled"
    db.commit()
    db.refresh(job)
    return job


@router.get("/api/audit")
def list_audit_logs(limit: int = Query(default=40, ge=1, le=200), db: Session = Depends(get_db)):
    rows = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": row.id,
            "event_type": row.event_type,
            "actor": row.actor,
            "target_id": row.target_id,
            "details": json.loads(row.details_json),
            "created_at": row.created_at,
        }
        for row in rows
    ]
