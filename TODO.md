# AegisMCP — Capstone TODO

## Phase 1 — Inspection & Setup
- [x] Inspect local workspace and existing repositories (no prior Homingo capstone found; initialized `aegis-mcp` in scratch workspace)
- [x] Create `TODO.md` and `DEVELOPMENT_LOG.md`

## Phase 2 — Eight Homingo Modules
- [ ] **Module 1: Project Setup & Secrets Hygiene** — `config.py` fail-fast settings, `.env.example`, `.gitignore`, centralized LLM client, log redaction filter
- [ ] **Module 2: The Agent Loop** — Iterative loop, context management, tool selection & execution, max iterations, stop conditions, retry/error recovery, execution traces
- [ ] **Module 3: Tool Use & Structured Output** — Typed Pydantic tool schemas, multiple working tools, permission checks, structured model responses
- [ ] **Module 4: Human-in-the-Loop Approval** — Sensitive action detection, persistent approval queue, approve/reject endpoints, pause/resume execution, duplicate prevention, audit log
- [ ] **Module 5: MCP Server** — Official `mcp` Python SDK, independently runnable (`stdio` & `streamable-http`), tool discovery, typed invocation, structured outputs, error handling
- [ ] **Module 6: Reviewer Models & QA Gates** — Independent reviewer stage, structured review output, quality criteria, pass/fail, retry with feedback, retry limits, escalation, deterministic QA fallback
- [ ] **Module 7: Scheduled Jobs** — Persistent scheduled tasks, recurring execution, background worker, retry handling, execution history, pause/resume/cancel, duplicate execution prevention
- [ ] **Module 8: Deploy & Demo** — Production frontend, production backend, persistent database + migrations, `/health`, logging, CORS, live deployment

## Phase 3 & 4 — Frontend & User Journey
- [ ] Landing page + Main Dashboard + Agent Workspace + Execution Monitor
- [ ] Tool Activity + MCP Status + Approval Center + Reviewer Results
- [ ] Scheduled Jobs + Execution History + Settings
- [ ] Explicit Demo Mode banner when live LLM API key is not configured

## Phase 5 & 6 — Security & Testing
- [ ] Security audit (CORS, secret redaction, no SQLi/shell injection, approval enforcement, rate limiting)
- [ ] Backend unit, integration, MCP, agent loop, approval, QA, scheduler tests
- [ ] Frontend typecheck + production build

## Phase 7, 8 & 9 — GitHub & Live Deployment
- [ ] Push public GitHub repo under `pavitra-G16/aegis-mcp`
- [ ] Deploy backend + PostgreSQL/persistent DB + MCP + frontend
- [ ] Verify live URLs in browser & API checks
