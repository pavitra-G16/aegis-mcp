# AegisMCP — Demo Walkthrough Guide

This guide walks a reviewer through the **complete user journey** to verify all 8 Homingo
course modules end-to-end. No LLM API key is required — the platform runs fully in
**Demo Mode** with deterministic planning and live MCP, database, and HITL functionality.

## Prerequisites

1. Backend running: `cd backend && PYTHONPATH=. uvicorn app.main:app --port 8000`
2. Frontend running: `cd frontend && npm run start` (or `npm run dev`)
3. Open http://localhost:3000

---

## Step 1 — Overview Dashboard (Modules 1, 5, 6, 7, 8)

1. Open **Overview** tab (default on load).
2. Verify the **Runtime Mode** card shows **"Demo Mode"** with the explanation about
   deterministic planning — confirming Module 1's explicit Demo Mode labelling.
3. The **MCP Server Status** KPI shows **"Connected"** with **"4 MCP + 4 built-in tools"**
   — confirming Module 5 is live.
4. All 8 module chips show a green ✓ checkmark.

---

## Step 2 — Run an Agent Task (Modules 2, 3, 4, 5)

1. Click **"Launch Agent Workspace"** or the **Agent Workspace** tab.
2. Keep the first preset objective:
   > _"Audit production release readiness using MCP tools and publish deployment manifest"_
3. Click **"Run Agent Task"**.
4. The run will reach **"awaiting_approval"** status (amber badge) — the agent loop
   (Module 2) selected `mcp_deployment_manifest_publish` (a HITL-required MCP tool, Module 5)
   and paused for human approval (Module 4).
5. An amber banner appears: _"Execution paused for Human-in-the-Loop approval."_

---

## Step 3 — Approve the HITL Request (Module 4)

1. Click the **Approval Center** tab.
2. Verify **1 pending approval** for `mcp_deployment_manifest_publish` (high risk, MCP source).
3. The arguments JSON shows the exact tool call arguments from the agent.
4. Optionally enter a reviewer note (e.g. _"Verified by demo reviewer"_).
5. Click **"Approve & Resume"**.

---

## Step 4 — Verify Completed Execution (Modules 2, 3, 5, 6)

1. Return to the **Agent Workspace** tab.
2. The run now shows **"completed"** (green badge).
3. Scroll to **"Independent QA Reviewer Gate"** — verify:
   - `PASSED` with score `≥ 75/100`
   - `reviewer_mode: deterministic_qa` (Module 6's labelled fallback)
4. The **Structured Output** card shows:
   - `summary`, `findings`, `actions_taken`, `recommendations`, `confidence`
5. The **Execution Trace Timeline** shows multiple steps, including traces with
   `tool_source: mcp` (confirming Module 5 real MCP invocation).

---

## Step 5 — Reject a Run (Module 4)

1. Click **"Run Agent Task"** again with objective:
   > _"Generate incident report and publish it"_
2. Wait for `awaiting_approval` on `incident_report_publisher`.
3. In **Approval Center**, click **"Reject"**.
4. Run status becomes **"rejected"** — confirming halt-on-rejection behavior.

---

## Step 6 — Inspect MCP & Tools (Module 5)

1. Click the **MCP & Tools** tab.
2. Verify the **MCP Server banner** shows `Connected` with transport `stdio`.
3. All 4 MCP tools are displayed with their JSON input schemas (expand "View JSON Input Schema").
4. All 4 Built-in tools with Pydantic schemas are shown.
5. The **Recent Tool Invocation Activity** log shows tool calls from previous runs.

---

## Step 7 — Create and Trigger a Scheduled Job (Module 7)

1. Click the **Scheduled Jobs** tab.
2. Keep default name and objective, click **"Create Scheduled Job"**.
3. Click **"Trigger Now"** next to the new job.
4. Verify the trigger executes successfully (run completes, status shows in result).
5. Click **"Pause"** → verify status changes to `paused`.
6. Click **"Resume"** → back to `active`.
7. Click **"Cancel"** → job is permanently cancelled.

---

## Step 8 — Settings & Audit Log (Modules 1, 4, 8)

1. Click the **Settings & Audit** tab.
2. The **Runtime Environment** card shows API endpoint, provider, and QA reviewer mode.
3. The **Security & Governance Audit Log** shows events including
   `approval_decided` and `approval_created` entries — confirming persistent audit trail.
4. Optionally enter an admin token and click **Save** to test the token auth flow.

---

## Health Check

```bash
curl http://localhost:8000/health
```

Expected:
```json
{
  "status": "healthy",
  "service": "AegisMCP",
  "environment": "development",
  "mode": "demo",
  "timestamp": "2026-..."
}
```

---

## What All 8 Modules Demonstrate

| Module | Test Action |
|---|---|
| 1. Secrets & Config | DEMO MODE banner; no hardcoded keys; redaction in logs |
| 2. Agent Loop | Trace timeline with iteration numbers and phases |
| 3. Tool Use & Output | Structured Output card with typed `AgentOutput` fields |
| 4. HITL Approval | Approve → resume; Reject → halt; duplicate 409 in test suite |
| 5. MCP Server | "Connected · stdio · 4 tools"; MCP traces in timeline |
| 6. QA Reviewer | PASSED badge with score and `deterministic_qa` label |
| 7. Scheduler | Create → trigger → pause → resume → cancel lifecycle |
| 8. Deploy | `/health` endpoint; Alembic migrations; CORS; persistent DB |
