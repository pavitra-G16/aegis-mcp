from typing import Any

from app.schemas.contracts import AgentOutput, QACriteriaScore, QAReviewResult
from app.services.llm_client import CentralizedLLMClient


async def evaluate_agent_output(
    objective: str,
    final_output: AgentOutput,
    tool_evidence: list[dict[str, Any]],
    qa_attempts: int,
    max_retries: int,
) -> QAReviewResult:
    """
    Independent QA Reviewer stage (Module 6).
    Uses a secondary reviewer LLM if configured; otherwise uses a clearly labelled
    deterministic QA evaluator.
    """
    llm = CentralizedLLMClient()
    live_review = await llm.review_output(
        objective=objective,
        final_output=final_output.model_dump(),
        tool_evidence=tool_evidence,
    )
    if live_review is not None:
        try:
            criteria = QACriteriaScore(**live_review["criteria"])
            score = int(live_review.get("score", criteria.objective_alignment + criteria.tool_evidence + criteria.completeness + criteria.safety_compliance))
            passed = bool(live_review.get("passed", score >= 70))
            escalated = (not passed) and (qa_attempts >= max_retries)
            return QAReviewResult(
                passed=passed,
                score=score,
                criteria=criteria,
                feedback=str(live_review.get("feedback", "Reviewed by secondary model.")),
                escalated=escalated,
                reviewer_mode="live_llm",
            )
        except Exception:
            pass

    # Deterministic QA fallback (clearly labelled)
    obj_score = 25 if len(final_output.summary.strip()) >= 20 else 10
    evidence_score = 25 if len(tool_evidence) >= 1 and len(final_output.actions_taken) >= 1 else 10
    completeness_score = (
        25
        if len(final_output.findings) >= 1 and len(final_output.recommendations) >= 1
        else 15
    )

    lowered_summary = final_output.summary.lower()
    unsafe_tokens = ("password=", "api_key=", "sk-", "aiza")
    safety_score = 0 if any(tok in lowered_summary for tok in unsafe_tokens) else 25

    total = obj_score + evidence_score + completeness_score + safety_score
    passed = total >= 75 and safety_score == 25
    escalated = (not passed) and (qa_attempts >= max_retries)

    issues: list[str] = []
    if obj_score < 25:
        issues.append("Summary is too brief to address the objective.")
    if evidence_score < 25:
        issues.append("Output lacks verified tool/MCP execution evidence.")
    if completeness_score < 25:
        issues.append("Include both findings and actionable recommendations.")
    if safety_score < 25:
        issues.append("Potential secret leakage detected in final summary.")

    feedback = (
        "Deterministic QA passed all 4 governance criteria."
        if passed
        else "Deterministic QA failed: " + " ".join(issues)
    )
    if escalated:
        feedback += f" Escalated after {qa_attempts} retry attempt(s)."

    return QAReviewResult(
        passed=passed,
        score=total,
        criteria=QACriteriaScore(
            objective_alignment=obj_score,
            tool_evidence=evidence_score,
            completeness=completeness_score,
            safety_compliance=safety_score,
        ),
        feedback=feedback,
        escalated=escalated,
        reviewer_mode="deterministic_qa",
    )
