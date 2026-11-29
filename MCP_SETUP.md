# AegisMCP — MCP Server Setup Guide

## Overview

The `mcp_server/server.py` is a **standalone FastMCP server** built with the official
`mcp` Python SDK. It exposes 4 governance and release-readiness tools and supports both
local (`stdio`) and remote (`streamable-http`) transports.

## Tools Available

| Tool | Risk | HITL | Description |
|---|---|---|---|
| `mcp_knowledge_search` | low | No | Search AegisMCP engineering & governance knowledge base |
| `mcp_release_readiness_audit` | low | No | Score production release readiness (0–100) |
| `mcp_dependency_risk_scan` | low | No | Scan package specs for pinning hygiene |
| `mcp_deployment_manifest_publish` | high | **Yes** | Generate a signed SHA-256 deployment manifest |

## Running the MCP Server

### Option A — stdio (default, automatic)

The backend starts the MCP server automatically as a subprocess when `MCP_TRANSPORT=stdio`.
No manual startup required.

To run standalone for testing:
```bash
cd aegis-mcp
pip install -r mcp_server/requirements.txt
python -m mcp_server.server --transport stdio
```

### Option B — streamable-http (remote / cloud)

For production cloud deployments where the backend and MCP server run as separate services:

```bash
python -m mcp_server.server --transport streamable-http --host 0.0.0.0 --port 8001
```

Then set in the backend environment:
```env
MCP_TRANSPORT=streamable_http
MCP_SERVER_URL=https://your-mcp-service.example.com/mcp
```

## Connecting an MCP Client (Claude Desktop / Cursor / Cline)

Add to your MCP client config (e.g. `~/.config/claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "aegis-mcp": {
      "command": "python",
      "args": ["-m", "mcp_server.server", "--transport", "stdio"],
      "cwd": "/path/to/aegis-mcp",
      "env": {
        "PYTHONPATH": "/path/to/aegis-mcp"
      }
    }
  }
}
```

## Tool Input Schemas

### mcp_knowledge_search
```json
{
  "query": "secrets redaction",
  "category": "security"
}
```
Category options: `all`, `security`, `agent`, `hitl`, `mcp`, `qa`, `scheduler`

### mcp_release_readiness_audit
```json
{
  "service_name": "aegis-backend",
  "has_health_endpoint": true,
  "has_migrations": true,
  "has_secrets_redaction": true,
  "has_tests": true
}
```
Returns `readiness_score` (0–100) and `blockers` list.

### mcp_dependency_risk_scan
```json
{
  "packages": ["fastapi>=0.115.0", "requests", "sqlalchemy==2.0.36"]
}
```
Returns pinning hygiene report with per-package risk levels.

### mcp_deployment_manifest_publish ⚠️ HITL Required
```json
{
  "environment": "production",
  "version": "1.0.0",
  "checklist_score": 100
}
```
Returns a signed manifest with `manifest_id` (SHA-256 derived) when score ≥ 75.
**This tool always triggers a Human-in-the-Loop approval gate before execution.**

## Testing the MCP Server

```bash
cd aegis-mcp
PYTHONPATH=. .venv/bin/pytest mcp_server/tests/test_mcp_server.py -v
```

5 tests covering all 4 tools + server identity — all pass.
