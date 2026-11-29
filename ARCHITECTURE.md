# AegisMCP — Architecture Reference

## Directory Structure

```
aegis-mcp/
├── backend/                        # FastAPI application
│   ├── app/
│   │   ├── api/routes.py           # All REST endpoints
│   │   ├── core/
│   │   │   ├── config.py           # Pydantic BaseSettings (fail-fast)
│   │   │   ├── logging.py          # SecretRedactionFilter
│   │   │   └── security.py         # Rate limiter, auth, injection detection
│   │   ├── db/session.py           # SQLAlchemy engine + session factory
│   │   ├── models/entities.py      # ORM table definitions
│   │   ├── schemas/contracts.py    # Pydantic request/response schemas
│   │   ├── services/
│   │   │   ├── agent_engine.py     # Bounded agent loop (Module 2)
│   │   │   ├── llm_client.py       # Centralized model client (Module 1)
│   │   │   ├── mcp_client.py       # MCP SDK client (Module 5)
│   │   │   ├── qa_reviewer.py      # Independent QA gate (Module 6)
│   │   │   └── scheduler.py        # Background scheduler loop (Module 7)
│   │   ├── tools/registry.py       # Built-in Pydantic tool definitions
│   │   └── main.py                 # FastAPI app + CORS + lifespan
│   ├── alembic/versions/           # Database migrations
│   ├── tests/test_aegis.py         # 7 integration tests
│   └── requirements.txt
│
├── mcp_server/                     # Standalone MCP server (Module 5)
│   ├── server.py                   # FastMCP server with 4 tools
│   ├── tests/test_mcp_server.py    # 5 unit tests
│   └── requirements.txt
│
├── frontend/                       # Next.js 16 + TypeScript + Tailwind v4
│   └── src/
│       ├── app/
│       │   ├── page.tsx            # Main page with tab state management
│       │   ├── layout.tsx          # HTML shell, dark theme
│       │   └── globals.css         # Design tokens + Tailwind import
│       ├── components/
│       │   ├── OverviewDashboard.tsx   # KPI grid, module checklist
│       │   ├── AgentWorkspace.tsx      # Launcher + trace timeline
│       │   ├── ApprovalCenter.tsx      # HITL approve/reject + history
│       │   ├── McpAndToolsPanel.tsx    # Tool catalog + activity log
│       │   ├── ScheduledJobsPanel.tsx  # Job CRUD + trigger + lifecycle
│       │   └── SettingsAndAuditPanel.tsx # Token management + audit log
│       └── lib/
│           ├── api.ts              # Typed API client (fetch wrapper)
│           └── types.ts            # Shared TypeScript interfaces
│
├── .env.example                    # Full annotated environment template
├── .gitignore
├── LICENSE
├── README.md
├── ARCHITECTURE.md
├── DEPLOYMENT.md
├── MCP_SETUP.md
└── DEMO_GUIDE.md
```

## Data Model

```
agent_runs ─────────────────────────────────────────────────
  id (UUID), objective, status, mode, model_name
  iteration_count, max_iterations
  final_output_json (AgentOutput schema)
  reviewer_status, reviewer_score, reviewer_feedback, reviewer_mode
  qa_attempts, scheduled_job_id, created_at, updated_at, completed_at

execution_traces ───────────────────────────────────────────
  id, run_id (FK → agent_runs), step_number, phase
  tool_name, tool_source (builtin|mcp), summary
  payload_json, latency_ms, created_at

approval_requests ──────────────────────────────────────────
  id, run_id (FK), tool_name, tool_source
  action_summary, arguments_json, risk_level
  idempotency_key (UNIQUE), status (pending|approved|rejected)
  reviewer_note, decided_by, created_at, decided_at

scheduled_jobs ─────────────────────────────────────────────
  id, name, objective, interval_seconds, cron_label
  status (active|paused|cancelled), is_running (dedup lock)
  retry_count, max_retries, run_count
  last_run_id, last_error, last_run_at, next_run_at, created_at

audit_logs ─────────────────────────────────────────────────
  id, event_type, actor, target_id, details_json, created_at
```

## Agent Loop Flow

```
POST /api/runs
  │
  ├─ sanitize_objective() + detect_prompt_injection()
  ├─ record audit if injection patterns found
  │
  ├─ LOOP (up to AGENT_MAX_ITERATIONS):
  │    ├─ llm.decide_next_step(objective, tools, history, qa_feedback)
  │    │     → AgentDecision {action, reasoning, tool_name, tool_arguments}
  │    │
  │    ├─ if action == "call_tool":
  │    │    ├─ check tool.requires_approval
  │    │    │    └─ if True → persist ApprovalRequest → status=awaiting_approval → RETURN
  │    │    ├─ validate args (Pydantic)
  │    │    ├─ execute (builtin handler OR mcp.call_tool)
  │    │    └─ record ExecutionTrace (tool_result)
  │    │
  │    └─ if action == "finish":
  │         ├─ parse AgentOutput (Pydantic)
  │         └─ BREAK
  │
  ├─ QA REVIEW GATE:
  │    ├─ evaluate 4 criteria (live LLM or deterministic fallback)
  │    ├─ if passed → status=completed
  │    └─ if failed and retries remain → rerun loop with qa_feedback
  │         else → status=completed (escalated=True)
  │
  └─ Persist final_output_json, reviewer_* fields

POST /api/approvals/{id}/decide
  ├─ idempotency check → 409 if already decided
  ├─ approve → resume execute_agent_run() from checkpoint
  └─ reject → status=rejected
```
