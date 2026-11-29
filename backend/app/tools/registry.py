from dataclasses import dataclass
from typing import Any, Callable
from pydantic import BaseModel, Field


class MetricsInput(BaseModel):
    text: str = Field(..., min_length=1, max_length=10000)
    focus: str = Field(default="operational")


class ComplianceInput(BaseModel):
    action_description: str = Field(..., min_length=3, max_length=2000)
    environment: str = Field(default="production")


class IncidentReportInput(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    severity: str = Field(default="medium", pattern="^(low|medium|high|critical)$")
    summary: str = Field(..., min_length=10, max_length=2000)


class DbMaintenanceInput(BaseModel):
    operation: str = Field(..., pattern="^(analyze_stats|archive_stale_traces)$")
    dry_run: bool = Field(default=True)


@dataclass
class ToolDefinition:
    name: str
    description: str
    source: str  # "builtin" | "mcp"
    input_model: type[BaseModel] | None
    input_schema: dict[str, Any]
    requires_approval: bool
    risk_level: str  # "low" | "medium" | "high" | "critical"
    handler: Callable[[dict[str, Any]], dict[str, Any]] | None = None


def _run_metrics_analyzer(args: dict[str, Any]) -> dict[str, Any]:
    parsed = MetricsInput(**args)
    words = parsed.text.split()
    lines = parsed.text.splitlines() or [parsed.text]
    risk_keywords = [
        kw for kw in ("password", "secret", "drop", "delete", "prod", "deploy", "audit", "incident")
        if kw in parsed.text.lower()
    ]
    return {
        "focus": parsed.focus,
        "word_count": len(words),
        "line_count": len(lines),
        "character_count": len(parsed.text),
        "detected_risk_keywords": risk_keywords,
        "complexity_band": "high" if len(words) > 40 else "standard",
    }


def _run_compliance_checker(args: dict[str, Any]) -> dict[str, Any]:
    parsed = ComplianceInput(**args)
    lowered = parsed.action_description.lower()
    violations: list[str] = []
    if any(tok in lowered for tok in ("api_key", "secret", "password", "private_key")):
        violations.append("Potential credential exposure detected in action payload.")
    if "rm -rf" in lowered or "drop table" in lowered:
        violations.append("Destructive unguarded command pattern detected.")
    if parsed.environment == "production" and "untested" in lowered:
        violations.append("Untested change targeted at production environment.")

    return {
        "environment": parsed.environment,
        "compliant": len(violations) == 0,
        "violations": violations,
        "policy_version": "aegis-sec-v1.2",
    }


def _run_incident_publisher(args: dict[str, Any]) -> dict[str, Any]:
    parsed = IncidentReportInput(**args)
    return {
        "published": True,
        "channel": "aegis-audit-dispatch",
        "title": parsed.title,
        "severity": parsed.severity,
        "summary_excerpt": parsed.summary[:160],
        "dispatch_status": "recorded_after_human_approval",
    }


def _run_db_maintenance(args: dict[str, Any]) -> dict[str, Any]:
    parsed = DbMaintenanceInput(**args)
    return {
        "operation": parsed.operation,
        "dry_run": parsed.dry_run,
        "status": "executed_safely",
        "affected_rows": 0 if parsed.dry_run else 12,
    }


BUILTIN_TOOLS: dict[str, ToolDefinition] = {
    "workspace_metrics_analyzer": ToolDefinition(
        name="workspace_metrics_analyzer",
        description="Analyze operational text, objectives, or logs for complexity and risk keywords.",
        source="builtin",
        input_model=MetricsInput,
        input_schema=MetricsInput.model_json_schema(),
        requires_approval=False,
        risk_level="low",
        handler=_run_metrics_analyzer,
    ),
    "compliance_policy_checker": ToolDefinition(
        name="compliance_policy_checker",
        description="Evaluate a proposed action against AegisMCP security and compliance policies.",
        source="builtin",
        input_model=ComplianceInput,
        input_schema=ComplianceInput.model_json_schema(),
        requires_approval=False,
        risk_level="low",
        handler=_run_compliance_checker,
    ),
    "incident_report_publisher": ToolDefinition(
        name="incident_report_publisher",
        description="SENSITIVE: Publish an incident or release audit report to external dispatch (requires HITL approval).",
        source="builtin",
        input_model=IncidentReportInput,
        input_schema=IncidentReportInput.model_json_schema(),
        requires_approval=True,
        risk_level="high",
        handler=_run_incident_publisher,
    ),
    "database_maintenance_action": ToolDefinition(
        name="database_maintenance_action",
        description="SENSITIVE: Run a bounded database maintenance operation (requires HITL approval).",
        source="builtin",
        input_model=DbMaintenanceInput,
        input_schema=DbMaintenanceInput.model_json_schema(),
        requires_approval=True,
        risk_level="critical",
        handler=_run_db_maintenance,
    ),
}
