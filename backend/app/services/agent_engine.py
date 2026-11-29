import hashlib
import json
import logging
import time
from datetime import datetime, timezone
from typing import Any

from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import detect_prompt_injection, sanitize_objective
from app.models.entities import AgentRun, ApprovalRequest, AuditLog, ExecutionTrace
from app.schemas.contracts import AgentOutput
from app.services.llm_client import AgentDecision, CentralizedLLMClient
from app.services.mcp_client import call_mcp_tool, list_mcp_tools
from app.services.qa_reviewer import evaluate_agent_output
from app.tools.registry import BUILTIN_TOOLS

logger = logging.getLogger(__name__)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _record_trace(
    db: Session,
    run_id: str,
    step_number: int,
    phase: str,
    summary: str,
    payload: Any = None,
    tool_name: str | None = None,
    tool_source: str | None = None,
    latency_ms: int = 0,
) -> None:
    trace = ExecutionTrace(
        run_id=run_id,
        step_number=step_number,
        phase=phase,
        tool_name=tool_name,
        tool_source=tool_source,
        summary=summary,
        payload_json=json.dumps(payload, default=str) if payload is not None else None,
        latency_ms=latency_ms,
    )
    db.add(trace)
    db.commit()


def _record_audit(
    db: Session,
    event_type: str,
    actor: str,
    target_id: str,
    details: dict[str, Any],
) -> None:
    db.add(
        AuditLog(
            event_type=event_type,
            actor=actor,
            target_id=target_id,
            details_json=json.dumps(details, default=str),
        )
    )
    db.commit()


async def _gather_available_tools() -> list[dict[str, Any]]:
    tools: list[dict[str, Any]] = []
    for t in BUILTIN_TOOLS.values():
        tools.append(
            {
                "name": t.name,
                "description": t.description,
                "source": "builtin",
                "input_schema": t.input_schema,
                "requires_approval": t.requires_approval,
                "risk_level": t.risk_level,
            }
        )
    mcp_info = await list_mcp_tools()
    if mcp_info.get("connected"):
        tools.extend(mcp_info["tools"])
    return tools


async def _execute_tool_with_retry(
    tool_meta: dict[str, Any],
    arguments: dict[str, Any],
    max_attempts: int = 2,
) -> dict[str, Any]:
    """Validate arguments and execute a built-in or MCP tool with bounded retry."""
    name = tool_meta["name"]
    source = tool_meta["source"]
    last_exc: Exception | None = None

    for attempt in range(1, max_attempts + 1):
        try:
            if source == "builtin":
                tool_def = BUILTIN_TOOLS[name]
                if tool_def.input_model is not None:
                    validated = tool_def.input_model(**arguments)
                    clean_args = validated.model_dump()
                else:
                    clean_args = arguments
                assert tool_def.handler is not None
                return tool_def.handler(clean_args)
            elif source == "mcp":
                return await call_mcp_tool(name, arguments)
            else:
                raise ValueError(f"Unsupported tool source: {source}")
        except ValidationError as exc:
            raise ValueError(f"Invalid arguments for tool '{name}': {exc}") from exc
        except Exception as exc:
            last_exc = exc
            logger.warning("Tool '%s' attempt %d failed: %s", name, attempt, exc)
    raise RuntimeError(f"Tool '{name}' failed after {max_attempts} attempts: {last_exc}")


def _rebuild_history_from_traces(run: AgentRun) -> list[dict[str, Any]]:
    history: list[dict[str, Any]] = []
    for tr in sorted(run.traces, key=lambda x: x.step_number):
        if tr.phase == "tool_result" and tr.payload_json:
            payload = json.loads(tr.payload_json)
            history.append(
                {
                    "type": "tool_result",
                    "tool_name": tr.tool_name,
                    "tool_source": tr.tool_source,
                    "result": payload,
                }
            )
    return history


async def execute_agent_run(db: Session, run: AgentRun) -> AgentRun:
    """Execute or resume an AgentRun through tool loop, HITL gate, and QA reviewer."""
    settings = get_settings()
    llm = CentralizedLLMClient()

    cleaned_objective = sanitize_objective(run.objective)
    injections = detect_prompt_injection(cleaned_objective)
    if injections and run.iteration_count == 0:
        _record_audit(
            db,
            event_type="prompt_injection_flagged",
            actor="security_guard",
            target_id=run.id,
            details={"patterns_matched": injections},
        )

    run.status = "running"
    run.mode = llm.mode
    run.model_name = llm.model_label
    db.commit()

    available_tools = await _gather_available_tools()
    tool_map = {t["name"]: t for t in available_tools}
    history = _rebuild_history_from_traces(run)
    step_num = max((t.step_number for t in run.traces), default=0)
    qa_feedback: str | None = None

    while run.iteration_count < run.max_iterations:
        run.iteration_count += 1
        db.commit()

        t0 = time.monotonic()
        try:
            decision: AgentDecision = await llm.decide_next_step(
                objective=cleaned_objective,
                available_tools=available_tools,
                history=history,
                qa_feedback=qa_feedback,
            )
        except Exception as exc:
            run.status = "failed"
            run.error_message = f"Model invocation failed: {exc}"
            db.commit()
            step_num += 1
            _record_trace(db, run.id, step_num, "error", run.error_message)
            return run

        plan_ms = int((time.monotonic() - t0) * 1000)
        step_num += 1
        _record_trace(
            db,
            run.id,
            step_num,
            "plan",
            decision.reasoning,
            payload={"action": decision.action, "tool_name": decision.tool_name},
            latency_ms=plan_ms,
        )

        if decision.action == "call_tool":
            tool_name = decision.tool_name or ""
            if tool_name not in tool_map:
                step_num += 1
                err = f"Tool '{tool_name}' is not registered or unavailable."
                _record_trace(db, run.id, step_num, "error", err)
                history.append({"type": "tool_error", "tool_name": tool_name, "error": err})
                continue

            tool_meta = tool_map[tool_name]
            args = decision.tool_arguments or {}

            # Module 4: Human-in-the-Loop Gate for sensitive tools
            if tool_meta["requires_approval"]:
                raw_key = f"{run.id}:{tool_name}:{json.dumps(args, sort_keys=True)}"
                idempotency_key = hashlib.sha256(raw_key.encode("utf-8")).hexdigest()
                existing = (
                    db.query(ApprovalRequest)
                    .filter(ApprovalRequest.idempotency_key == idempotency_key)
                    .first()
                )
                if existing is None:
                    approval = ApprovalRequest(
                        run_id=run.id,
                        tool_name=tool_name,
                        tool_source=tool_meta["source"],
                        action_summary=f"Execute {tool_name} ({tool_meta['source'].upper()})",
                        arguments_json=json.dumps(args, default=str),
                        risk_level=tool_meta["risk_level"],
                        idempotency_key=idempotency_key,
                        status="pending",
                    )
                    db.add(approval)
                    run.status = "awaiting_approval"
                    db.commit()
                    step_num += 1
                    _record_trace(
                        db,
                        run.id,
                        step_num,
                        "approval_pause",
                        f"Paused for human approval before executing '{tool_name}'.",
                        payload={"approval_id": approval.id, "arguments": args},
                        tool_name=tool_name,
                        tool_source=tool_meta["source"],
                    )
                    _record_audit(
                        db,
                        event_type="approval_requested",
                        actor="agent_engine",
                        target_id=approval.id,
                        details={"run_id": run.id, "tool_name": tool_name},
                    )
                    return run
                elif existing.status == "pending":
                    run.status = "awaiting_approval"
                    db.commit()
                    return run
                elif existing.status == "rejected":
                    run.status = "rejected"
                    run.error_message = f"Human reviewer rejected '{tool_name}'."
                    db.commit()
                    return run

            # Execute non-sensitive tool
            t_tool = time.monotonic()
            step_num += 1
            _record_trace(
                db,
                run.id,
                step_num,
                "tool_call",
                f"Invoking {tool_meta['source']} tool '{tool_name}'",
                payload=args,
                tool_name=tool_name,
                tool_source=tool_meta["source"],
            )
            try:
                result = await _execute_tool_with_retry(tool_meta, args)
                tool_ms = int((time.monotonic() - t_tool) * 1000)
                step_num += 1
                _record_trace(
                    db,
                    run.id,
                    step_num,
                    "tool_result",
                    f"Completed '{tool_name}' successfully.",
                    payload=result,
                    tool_name=tool_name,
                    tool_source=tool_meta["source"],
                    latency_ms=tool_ms,
                )
                history.append(
                    {
                        "type": "tool_result",
                        "tool_name": tool_name,
                        "tool_source": tool_meta["source"],
                        "result": result,
                    }
                )
            except Exception as exc:
                tool_ms = int((time.monotonic() - t_tool) * 1000)
                step_num += 1
                _record_trace(
                    db,
                    run.id,
                    step_num,
                    "error",
                    f"Tool '{tool_name}' failed: {exc}",
                    tool_name=tool_name,
                    tool_source=tool_meta["source"],
                    latency_ms=tool_ms,
                )
                history.append({"type": "tool_error", "tool_name": tool_name, "error": str(exc)})
            continue

        # decision.action == "finish"
        try:
            structured_output = AgentOutput.model_validate(decision.final_output or {})
        except ValidationError as exc:
            qa_feedback = f"Final output failed schema validation: {exc}"
            continue

        # Module 6: Independent QA Reviewer Gate
        run.status = "reviewing"
        db.commit()
        qa_result = await evaluate_agent_output(
            objective=cleaned_objective,
            final_output=structured_output,
            tool_evidence=[h for h in history if h.get("type") == "tool_result"],
            qa_attempts=run.qa_attempts,
            max_retries=settings.qa_max_retries,
        )
        run.reviewer_score = qa_result.score
        run.reviewer_feedback = qa_result.feedback
        run.reviewer_mode = qa_result.reviewer_mode
        step_num += 1
        _record_trace(
            db,
            run.id,
            step_num,
            "qa_review",
            qa_result.feedback,
            payload=qa_result.model_dump(),
        )

        if qa_result.passed:
            run.reviewer_status = "passed"
            run.final_output_json = structured_output.model_dump_json()
            run.status = "completed"
            run.completed_at = _utcnow()
            db.commit()
            step_num += 1
            _record_trace(
                db,
                run.id,
                step_num,
                "final",
                "Agent run completed and passed QA gate.",
                payload=structured_output.model_dump(),
            )
            return run

        if qa_result.escalated:
            run.reviewer_status = "escalated"
            run.final_output_json = structured_output.model_dump_json()
            run.status = "completed"
            run.completed_at = _utcnow()
            db.commit()
            _record_audit(
                db,
                event_type="qa_escalated",
                actor="qa_reviewer",
                target_id=run.id,
                details={"score": qa_result.score, "feedback": qa_result.feedback},
            )
            return run

        # Retry with QA feedback
        run.qa_attempts += 1
        run.reviewer_status = "retrying"
        qa_feedback = qa_result.feedback
        db.commit()

    # Max iterations reached
    run.status = "failed"
    run.error_message = f"Reached max iterations ({run.max_iterations}) without completing."
    db.commit()
    return run


async def process_approval_decision(
    db: Session,
    approval: ApprovalRequest,
    decision: str,
    note: str,
    decided_by: str,
) -> AgentRun:
    """Approve or reject a pending HITL request and resume or halt the AgentRun."""
    if approval.status != "pending":
        raise ValueError(f"Approval {approval.id} is already '{approval.status}'.")

    run = db.query(AgentRun).filter(AgentRun.id == approval.run_id).first()
    if run is None:
        raise ValueError(f"Associated run {approval.run_id} not found.")

    approval.decided_by = decided_by
    approval.reviewer_note = note
    approval.decided_at = _utcnow()
    step_num = max((t.step_number for t in run.traces), default=0)

    if decision == "reject":
        approval.status = "rejected"
        run.status = "rejected"
        run.error_message = f"Action '{approval.tool_name}' rejected by {decided_by}. {note}".strip()
        run.completed_at = _utcnow()
        db.commit()
        step_num += 1
        _record_trace(
            db,
            run.id,
            step_num,
            "approval_resume",
            f"Human reviewer rejected '{approval.tool_name}'. Execution halted.",
            payload={"decision": "reject", "note": note, "decided_by": decided_by},
            tool_name=approval.tool_name,
            tool_source=approval.tool_source,
        )
        _record_audit(
            db,
            event_type="approval_rejected",
            actor=decided_by,
            target_id=approval.id,
            details={"run_id": run.id, "note": note},
        )
        return run

    # Approved: execute the approved sensitive tool now, then resume the agent loop!
    approval.status = "approved"
    db.commit()
    _record_audit(
        db,
        event_type="approval_granted",
        actor=decided_by,
        target_id=approval.id,
        details={"run_id": run.id, "tool_name": approval.tool_name},
    )

    available_tools = await _gather_available_tools()
    tool_map = {t["name"]: t for t in available_tools}
    tool_meta = tool_map.get(approval.tool_name)
    if tool_meta is None:
        run.status = "failed"
        run.error_message = f"Approved tool '{approval.tool_name}' is no longer available."
        db.commit()
        return run

    args = json.loads(approval.arguments_json)
    step_num += 1
    _record_trace(
        db,
        run.id,
        step_num,
        "approval_resume",
        f"Approved by {decided_by}; executing '{approval.tool_name}'.",
        payload={"decision": "approve", "note": note},
        tool_name=approval.tool_name,
        tool_source=approval.tool_source,
    )

    t0 = time.monotonic()
    result = await _execute_tool_with_retry(tool_meta, args)
    latency = int((time.monotonic() - t0) * 1000)
    step_num += 1
    _record_trace(
        db,
        run.id,
        step_num,
        "tool_result",
        f"Executed approved sensitive tool '{approval.tool_name}'.",
        payload=result,
        tool_name=approval.tool_name,
        tool_source=approval.tool_source,
        latency_ms=latency,
    )
    db.refresh(run)
    return await execute_agent_run(db, run)
