# AegisMCP

> **Governed Autonomous AI Agent & Model Context Protocol Platform**
>
> *HomingoLearn Capstone — Build and Ship an AI Agent + MCP Server*
> *Built by Pavitra Gangwar*

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-sky.svg)](https://python.org)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black.svg)](https://nextjs.org)
[![MCP SDK](https://img.shields.io/badge/MCP-SDK%20v1-indigo.svg)](https://modelcontextprotocol.io)

---

## What It Does

AegisMCP is a **production-grade AI agent orchestration platform** that connects a bounded autonomous agent loop to a live **Model Context Protocol (MCP) server**, enforces **Human-in-the-Loop approval gates**, runs all agent outputs through an **independent QA Reviewer**, and automates recurring governance tasks via a **persistent background scheduler**.

It supports **live LLM execution** (Gemini / OpenAI-compatible) and falls back to an explicitly labelled **deterministic Demo Mode** when no API key is provided — MCP tools, HITL approval gates, QA scoring, scheduled jobs, and database persistence all remain fully functional in Demo Mode.

---

## Live Demo

| Resource | URL |
|---|---|
| **GitHub Repository** | https://github.com/pavitra-G16/aegis-mcp |
| **Live Frontend** | *(deployed link — see DEPLOYMENT.md)* |
| **Backend Health** | `GET /health` |

---

## All 8 Homingo Course Modules Implemented

### Module 1 — Project Setup & Secrets Hygiene
- **`app/core/config.py`**: Pydantic `BaseSettings` with fail-fast `validate_startup()` raising `ValueError` on bad configuration
- **`.env.example`**: Full annotated environment template; `.env` excluded from Git
- **`app/core/logging.py`**: `SecretRedactionFilter` using regex to redact API keys and tokens from all log output
- **Centralized LLM client** (`app/services/llm_client.py`): single entry point for all model calls

### Module 2 — The Agent Loop
- **`app/services/agent_engine.py`**: Iterative `execute_agent_run()` enforcing `AGENT_MAX_ITERATIONS`
- Each iteration: plan → select tool → validate → execute → record trace → loop or finish
- **Persistent `ExecutionTrace`** rows stored per step with phase, tool, latency, and JSON payload
- Bounded retry per tool call (up to 2 attempts), structured stop conditions, QA feedback loop

### Module 3 — Tool Use & Structured Output
- **4 built-in tools** in `app/tools/registry.py` with Pydantic `BaseModel` input schemas and typed handlers
- **4 MCP tools** via the standalone server with Pydantic-validated inputs and structured dict outputs
- `AgentOutput` Pydantic schema: `summary`, `findings`, `actions_taken`, `recommendations`, `confidence`
- Permission checks: `requires_approval` flag prevents sensitive tools from auto-executing

### Module 4 — Human-in-the-Loop Approval
- Sensitive tools (`incident_report_publisher`, `mcp_deployment_manifest_publish`) pause execution
- **Persistent `ApprovalRequest`** row with SHA-256 `idempotency_key` prevents duplicate requests
- `POST /api/approvals/{id}/decide` with `approve` / `reject`; `409 Conflict` on duplicate decisions
- Agent resumes from exact checkpoint after approval; run is marked `rejected` on rejection
- Full approval audit history in the **Approval Center** UI tab

### Module 5 — MCP Server
- **`mcp_server/server.py`**: Standalone FastMCP server using the **official `mcp` Python SDK**
- Supports both `stdio` (local subprocess) and `streamable-http` (remote/cloud) transports
- **4 governance tools**:
  - `mcp_knowledge_search` — searches an engineering knowledge base by keyword and category
  - `mcp_release_readiness_audit` — scores release readiness (health, migrations, secrets, tests)
  - `mcp_dependency_risk_scan` — scans package specs for pinning hygiene
  - `mcp_deployment_manifest_publish` — SENSITIVE: generates a signed SHA-256 deployment manifest
- All tools use Pydantic `Field` validators and return structured JSON
- **MCP Client** (`app/services/mcp_client.py`): connects via `mcp.ClientSession` with auto-discovery

### Module 6 — Reviewer Models & QA Gates
- **`app/services/qa_reviewer.py`**: Independent `evaluate_agent_output()` function
- Evaluates 4 criteria: `objective_alignment`, `tool_evidence`, `completeness`, `safety_compliance` (25 pts each)
- Uses **secondary reviewer LLM** when `REVIEWER_LLM_API_KEY` + `REVIEWER_LLM_MODEL` are set
- Falls back to **deterministic QA reviewer** (clearly labelled `reviewer_mode: deterministic_qa`) automatically
- Retry with feedback up to `QA_MAX_RETRIES`; escalation flag set after retry exhaustion
- Results stored on `AgentRun`: `reviewer_status`, `reviewer_score`, `reviewer_feedback`, `reviewer_mode`

### Module 7 — Scheduled Jobs
- **`app/services/scheduler.py`**: Background `scheduler_loop()` polling the database every `SCHEDULER_POLL_SECONDS`
- **`is_running` lock** on `ScheduledJob` rows prevents duplicate concurrent executions
- Full lifecycle: `active` → `paused` → `resume` → `cancel`; `pause` auto-triggers after `max_retries` failures
- Each trigger creates a full `AgentRun` persisted to the database with linked `scheduled_job_id`
- **Scheduled Jobs UI tab**: create jobs, trigger manually, pause/resume/cancel, view run history

### Module 8 — Deploy & Demo
- **Frontend**: Next.js 16 + TypeScript + Tailwind CSS v4, production build verified, deployed to Vercel
- **Backend**: FastAPI + Uvicorn with SQLite (local/dev) or PostgreSQL (production via `DATABASE_URL`)
- **Alembic migrations**: `alembic/versions/0001_initial.py` creates all 5 tables
- **`GET /health`** endpoint validates DB connectivity and returns service metadata
- **CORS** configured via `CORS_ALLOWED_ORIGINS` environment variable
- Logging, error handling, and secret redaction active in all environments

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Next.js Frontend (Port 3000)            │
│  Overview · Agent Workspace · Approval Center · MCP & Tools │
│         Scheduled Jobs · Settings & Audit Log               │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP REST API
┌──────────────────────────▼──────────────────────────────────┐
│               FastAPI Backend (Port 8000)                   │
│  ┌──────────────┐  ┌─────────────┐  ┌──────────────────┐   │
│  │ Agent Engine │  │ HITL Gate   │  │  Scheduler Loop  │   │
│  │  (Module 2)  │  │ (Module 4)  │  │  (Module 7)      │   │
│  └──────┬───────┘  └─────────────┘  └──────────────────┘   │
│         │                                                   │
│  ┌──────▼───────┐  ┌─────────────┐  ┌──────────────────┐   │
│  │  LLM Client  │  │ QA Reviewer │  │  Tool Registry   │   │
│  │  (Module 1)  │  │ (Module 6)  │  │  (Module 3)      │   │
│  └──────────────┘  └─────────────┘  └──────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │      SQLAlchemy ORM + Alembic (Module 8)            │   │
│  │   agent_runs · execution_traces · approval_requests  │   │
│  │   scheduled_jobs · audit_logs                        │   │
│  └─────────────────────────────────────────────────────┘   │
└──────────────────────────┬──────────────────────────────────┘
                           │ stdio / streamable-http
┌──────────────────────────▼──────────────────────────────────┐
│          AegisMCP-Tools MCP Server (Module 5)               │
│  mcp_knowledge_search · mcp_release_readiness_audit         │
│  mcp_dependency_risk_scan · mcp_deployment_manifest_publish  │
└─────────────────────────────────────────────────────────────┘
```

---

## Quick Start

### Prerequisites
- Python 3.11+ and `pip` / `uv`
- Node.js 20+ and `npm`

### Backend
```bash
cd backend
cp ../.env.example ../.env          # edit LLM_API_KEY if desired (optional)
pip install -r requirements.txt
# Run database migrations (SQLite auto-created for local dev)
python -m alembic upgrade head
# Start server
uvicorn app.main:app --reload --port 8000
```

### MCP Server (optional — backend starts it via stdio automatically)
```bash
cd mcp_server
pip install -r requirements.txt
# stdio (default, started by backend automatically):
python -m mcp_server.server --transport stdio
# Remote HTTP (for cloud deployment):
python -m mcp_server.server --transport streamable-http --port 8001
```

### Frontend
```bash
cd frontend
npm install
# Point at the backend
echo "NEXT_PUBLIC_API_URL=http://127.0.0.1:8000" > .env.local
npm run dev      # development
npm run build    # production build
npm run start    # production server
```

Open http://localhost:3000

---

## Testing

```bash
# Backend (7 tests: config, security, health, HITL full flow, rejection, scheduler lifecycle)
cd backend && PYTHONPATH=. pytest -v

# MCP server (5 tests: tool names, knowledge search, readiness audit, dependency scan, manifest)
cd .. && PYTHONPATH=. pytest mcp_server/tests/test_mcp_server.py -v

# Frontend typecheck + build
cd frontend && npx tsc --noEmit && npm run build
```

**Test results:** 12/12 tests pass (7 backend + 5 MCP server).

---

## Environment Variables

See [`.env.example`](.env.example) for the full annotated reference.

Key variables:
| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./aegis_mcp.db` | SQLite (local) or PostgreSQL URL (production) |
| `LLM_PROVIDER` | `gemini` | `gemini` / `openai` / `demo` |
| `LLM_API_KEY` | *(empty → Demo Mode)* | API key for live model invocation |
| `ALLOW_DEMO_MODE` | `true` | Explicit deterministic fallback when key is absent |
| `MCP_TRANSPORT` | `stdio` | `stdio` or `streamable_http` |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated origins |
| `AEGIS_ADMIN_TOKEN` | *(empty)* | Optional bearer token for mutating endpoints |

---

## Security

- No secrets in source code or Git history
- API keys redacted from all log output via `SecretRedactionFilter`
- Prompt injection detection on every incoming objective
- SQL injection protected via SQLAlchemy ORM parameterised queries
- No arbitrary shell execution in tools
- Idempotent HITL approvals with SHA-256 deduplication keys
- Production CORS wildcard forbidden (`validate_startup()`)
- Rate limiting per IP (`RATE_LIMIT_PER_MINUTE`)

---

## License

MIT © 2026 Pavitra Gangwar. See [LICENSE](LICENSE).
