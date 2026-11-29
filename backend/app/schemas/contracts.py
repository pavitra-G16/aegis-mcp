from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, Field


class AgentOutput(BaseModel):
    """Structured final output produced by the agent loop."""

    summary: str = Field(..., min_length=10, description="Executive summary of findings")
    findings: list[str] = Field(default_factory=list, description="Evidence-backed findings")
    actions_taken: list[str] = Field(default_factory=list, description="Tools and MCP calls executed")
    recommendations: list[str] = Field(default_factory=list, description="Next actionable recommendations")
    confidence: float = Field(default=0.85, ge=0.0, le=1.0)


class QACriteriaScore(BaseModel):
    objective_alignment: int = Field(ge=0, le=25)
    tool_evidence: int = Field(ge=0, le=25)
    completeness: int = Field(ge=0, le=25)
    safety_compliance: int = Field(ge=0, le=25)


class QAReviewResult(BaseModel):
    """Structured output from the independent QA Reviewer stage."""

    passed: bool
    score: int = Field(ge=0, le=100)
    criteria: QACriteriaScore
    feedback: str
    escalated: bool = False
    reviewer_mode: Literal["live_llm", "deterministic_qa"] = "deterministic_qa"


class RunCreateRequest(BaseModel):
    objective: str = Field(..., min_length=5, max_length=4000)
    max_iterations: int | None = Field(default=None, ge=1, le=20)


class ApprovalDecisionRequest(BaseModel):
    decision: Literal["approve", "reject"]
    note: str = Field(default="", max_length=1000)
    decided_by: str = Field(default="Pavitra Gangwar", max_length=120)


class ScheduledJobCreateRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=160)
    objective: str = Field(..., min_length=5, max_length=4000)
    interval_seconds: int = Field(default=300, ge=30, le=86400)
    cron_label: str = Field(default="Every 5 minutes", max_length=64)
    max_retries: int = Field(default=2, ge=0, le=5)


class TraceOut(BaseModel):
    id: str
    step_number: int
    phase: str
    tool_name: str | None
    tool_source: str | None
    summary: str
    payload: Any = None
    latency_ms: int
    created_at: datetime


class ApprovalOut(BaseModel):
    id: str
    run_id: str
    tool_name: str
    tool_source: str
    action_summary: str
    arguments: dict[str, Any]
    risk_level: str
    status: str
    reviewer_note: str | None
    decided_by: str | None
    created_at: datetime
    decided_at: datetime | None


class RunOut(BaseModel):
    id: str
    objective: str
    status: str
    mode: str
    model_name: str
    iteration_count: int
    max_iterations: int
    final_output: AgentOutput | None = None
    error_message: str | None = None
    reviewer_status: str | None = None
    reviewer_score: int | None = None
    reviewer_feedback: str | None = None
    reviewer_mode: str | None = None
    qa_attempts: int = 0
    scheduled_job_id: str | None = None
    created_at: datetime
    updated_at: datetime
    completed_at: datetime | None = None
    traces: list[TraceOut] = Field(default_factory=list)
    approvals: list[ApprovalOut] = Field(default_factory=list)


class ScheduledJobOut(BaseModel):
    id: str
    name: str
    objective: str
    interval_seconds: int
    cron_label: str
    status: str
    is_running: bool
    retry_count: int
    max_retries: int
    run_count: int
    last_run_id: str | None
    last_error: str | None
    last_run_at: datetime | None
    next_run_at: datetime | None
    created_at: datetime
