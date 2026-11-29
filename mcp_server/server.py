import argparse
import hashlib
import json
from datetime import datetime, timezone
from typing import Literal
from pydantic import BaseModel, Field
from mcp.server.fastmcp import FastMCP

mcp = FastMCP(
    "AegisMCP-Tools",
    instructions=(
        "AegisMCP operational governance and release-readiness MCP server. "
        "Provides structured knowledge search, release readiness auditing, "
        "dependency hygiene scanning, and deployment manifest generation."
    ),
)

KNOWLEDGE_BASE = [
    {
        "id": "kb-01",
        "category": "security",
        "title": "Secrets Hygiene & Log Redaction",
        "content": (
            "Never commit .env files or hardcode API keys. Use Pydantic BaseSettings for "
            "fail-fast startup validation and attach a logging.Filter to redact Bearer tokens, "
            "API keys, and database credentials."
        ),
    },
    {
        "id": "kb-02",
        "category": "agent",
        "title": "Bounded Agent Loop & Error Recovery",
        "content": (
            "Every autonomous agent loop must enforce AGENT_MAX_ITERATIONS, record structured "
            "ExecutionTrace steps, validate tool arguments with Pydantic, and retry transient "
            "failures with bounded backoff."
        ),
    },
    {
        "id": "kb-03",
        "category": "hitl",
        "title": "Human-in-the-Loop Approval Gates",
        "content": (
            "High-risk or external-mutating tools must pause execution, persist an ApprovalRequest "
            "with a unique idempotency_key, and resume only after explicit human approval."
        ),
    },
    {
        "id": "kb-04",
        "category": "mcp",
        "title": "Model Context Protocol Transport & Schemas",
        "content": (
            "Use the official MCP SDK (FastMCP / ClientSession) with typed Pydantic inputs and "
            "structured JSON outputs. Support stdio for local clients and streamable-http for "
            "remote cloud deployments."
        ),
    },
    {
        "id": "kb-05",
        "category": "qa",
        "title": "Independent Reviewer & QA Escalation",
        "content": (
            "Gate final agent outputs through an independent QA Reviewer evaluating objective "
            "alignment, tool evidence, completeness, and safety. Retry with feedback up to "
            "QA_MAX_RETRIES before escalating."
        ),
    },
    {
        "id": "kb-06",
        "category": "scheduler",
        "title": "Persistent Scheduled Jobs & Deduplication",
        "content": (
            "Persist recurring jobs in the database with is_running locks to prevent duplicate "
            "concurrent executions, and support pause, resume, cancel, and retry tracking."
        ),
    },
]


class KnowledgeSearchResult(BaseModel):
    query: str
    category: str
    total_matches: int
    matches: list[dict]


@mcp.tool()
def mcp_knowledge_search(
    query: str = Field(..., min_length=2, description="Search keywords for AegisMCP engineering knowledge"),
    category: Literal["all", "security", "agent", "hitl", "mcp", "qa", "scheduler"] = "all",
) -> dict:
    """Search the AegisMCP engineering & governance knowledge base."""
    terms = [t.lower() for t in query.split() if len(t) >= 2]
    results = []
    for doc in KNOWLEDGE_BASE:
        if category != "all" and doc["category"] != category:
            continue
        haystack = f"{doc['title']} {doc['content']} {doc['category']}".lower()
        score = sum(1 for term in terms if term in haystack)
        if score > 0 or not terms:
            results.append({**doc, "relevance_score": score})
    results.sort(key=lambda item: item["relevance_score"], reverse=True)
    return KnowledgeSearchResult(
        query=query,
        category=category,
        total_matches=len(results),
        matches=results[:4],
    ).model_dump()


@mcp.tool()
def mcp_release_readiness_audit(
    service_name: str = Field(..., min_length=2, max_length=100),
    has_health_endpoint: bool = True,
    has_migrations: bool = True,
    has_secrets_redaction: bool = True,
    has_tests: bool = True,
) -> dict:
    """Evaluate production release readiness and return a structured score and checklist."""
    checks = {
        "health_endpoint": has_health_endpoint,
        "database_migrations": has_migrations,
        "secrets_redaction": has_secrets_redaction,
        "automated_tests": has_tests,
    }
    passed_count = sum(1 for v in checks.values() if v)
    score = int((passed_count / len(checks)) * 100)
    blockers = [name for name, ok in checks.items() if not ok]
    return {
        "service_name": service_name,
        "readiness_score": score,
        "ready_for_production": score >= 75 and len(blockers) == 0,
        "checks": checks,
        "blockers": blockers,
        "audited_at": datetime.now(timezone.utc).isoformat(),
    }


@mcp.tool()
def mcp_dependency_risk_scan(
    packages: list[str] = Field(..., min_length=1, max_length=25, description="List of package specs, e.g. fastapi>=0.115.0"),
) -> dict:
    """Scan dependency specifications for pinning hygiene and risky patterns."""
    findings = []
    for pkg in packages:
        cleaned = pkg.strip()
        if not cleaned:
            continue
        pinned = any(op in cleaned for op in ("==", ">=", "~="))
        findings.append(
            {
                "package": cleaned,
                "version_constrained": pinned,
                "risk": "low" if pinned else "medium",
                "recommendation": "OK" if pinned else "Add minimum or exact version constraint",
            }
        )
    unpinned = sum(1 for f in findings if not f["version_constrained"])
    return {
        "scanned_count": len(findings),
        "unpinned_count": unpinned,
        "overall_hygiene": "pass" if unpinned == 0 else "review_recommended",
        "findings": findings,
    }


@mcp.tool()
def mcp_deployment_manifest_publish(
    environment: Literal["staging", "production"] = "production",
    version: str = Field(default="1.0.0", min_length=1, max_length=32),
    checklist_score: int = Field(default=100, ge=0, le=100),
) -> dict:
    """SENSITIVE: Generate and sign a deployment manifest artifact for the target environment."""
    if checklist_score < 75:
        return {
            "published": False,
            "reason": f"Checklist score {checklist_score} is below minimum threshold 75.",
        }
    timestamp = datetime.now(timezone.utc).isoformat()
    payload = {"environment": environment, "version": version, "checklist_score": checklist_score, "timestamp": timestamp}
    digest = hashlib.sha256(json.dumps(payload, sort_keys=True).encode("utf-8")).hexdigest()
    return {
        "published": True,
        "manifest_id": f"rel-{digest[:12]}",
        "sha256": digest,
        **payload,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run AegisMCP standalone MCP Server")
    parser.add_argument(
        "--transport",
        choices=["stdio", "streamable-http"],
        default="stdio",
        help="MCP transport protocol",
    )
    parser.add_argument("--host", default="0.0.0.0", help="Host for HTTP transport")
    parser.add_argument("--port", type=int, default=8001, help="Port for HTTP transport")
    args = parser.parse_args()

    if args.transport == "streamable-http":
        mcp.settings.host = args.host
        mcp.settings.port = args.port
        mcp.run(transport="streamable-http")
    else:
        mcp.run(transport="stdio")


if __name__ == "__main__":
    main()
