import json
import logging
import os
import sys
from pathlib import Path
from typing import Any

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

from app.core.config import get_settings

logger = logging.getLogger(__name__)

SENSITIVE_MCP_TOOLS = {
    "mcp_deployment_manifest_publish": "high",
}

REPO_ROOT = str(Path(__file__).resolve().parents[3])


def _stdio_server_params() -> StdioServerParameters:
    env = os.environ.copy()
    existing_pp = env.get("PYTHONPATH", "")
    env["PYTHONPATH"] = f"{REPO_ROOT}:{existing_pp}" if existing_pp else REPO_ROOT
    return StdioServerParameters(
        command=sys.executable,
        args=["-m", "mcp_server.server", "--transport", "stdio"],
        env=env,
    )


async def list_mcp_tools() -> dict[str, Any]:
    """Discover tools from the live MCP server using the official MCP SDK."""
    settings = get_settings()
    try:
        if settings.mcp_transport == "streamable_http":
            from mcp.client.streamable_http import streamablehttp_client

            async with streamablehttp_client(settings.mcp_server_url) as (read, write, _):
                async with ClientSession(read, write) as session:
                    await session.initialize()
                    result = await session.list_tools()
                    return _format_tools(result.tools, "streamable_http", settings.mcp_server_url)
        else:
            async with stdio_client(_stdio_server_params()) as (read, write):
                async with ClientSession(read, write) as session:
                    await session.initialize()
                    result = await session.list_tools()
                    return _format_tools(result.tools, "stdio", "python -m mcp_server.server")
    except Exception as exc:
        logger.error("MCP tool discovery failed: %s", exc)
        return {
            "connected": False,
            "transport": settings.mcp_transport,
            "endpoint": settings.mcp_server_url if settings.mcp_transport == "streamable_http" else "stdio",
            "error": str(exc),
            "tools": [],
        }


def _format_tools(tools: list[Any], transport: str, endpoint: str) -> dict[str, Any]:
    formatted = []
    for tool in tools:
        risk = SENSITIVE_MCP_TOOLS.get(tool.name, "low")
        formatted.append(
            {
                "name": tool.name,
                "description": tool.description or "",
                "source": "mcp",
                "input_schema": tool.inputSchema if hasattr(tool, "inputSchema") else {},
                "requires_approval": tool.name in SENSITIVE_MCP_TOOLS,
                "risk_level": risk,
            }
        )
    return {
        "connected": True,
        "transport": transport,
        "endpoint": endpoint,
        "tools": formatted,
    }


async def call_mcp_tool(tool_name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    """Invoke a tool on the live MCP server and parse its structured JSON result."""
    settings = get_settings()
    if settings.mcp_transport == "streamable_http":
        from mcp.client.streamable_http import streamablehttp_client

        async with streamablehttp_client(settings.mcp_server_url) as (read, write, _):
            async with ClientSession(read, write) as session:
                await session.initialize()
                res = await session.call_tool(tool_name, arguments=arguments)
                return _parse_mcp_result(res)
    else:
        async with stdio_client(_stdio_server_params()) as (read, write):
            async with ClientSession(read, write) as session:
                await session.initialize()
                res = await session.call_tool(tool_name, arguments=arguments)
                return _parse_mcp_result(res)


def _parse_mcp_result(res: Any) -> dict[str, Any]:
    if getattr(res, "isError", False):
        text_parts = [getattr(c, "text", str(c)) for c in (res.content or [])]
        raise RuntimeError("MCP tool returned error: " + " ".join(text_parts))

    if hasattr(res, "structuredContent") and res.structuredContent is not None:
        return res.structuredContent

    texts = []
    for item in res.content or []:
        text = getattr(item, "text", None)
        if text:
            try:
                return json.loads(text)
            except json.JSONDecodeError:
                texts.append(text)
    return {"raw_output": "\n".join(texts)}
