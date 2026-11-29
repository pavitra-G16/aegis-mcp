"use client";

import { Activity, CheckCircle2, Cpu, ShieldAlert, Wrench, XCircle } from "lucide-react";
import type { AgentRun, ToolsResponse } from "@/lib/types";

interface Props {
  tools: ToolsResponse | null;
  runs: AgentRun[];
}

export default function McpAndToolsPanel({ tools, runs }: Props) {
  const mcp = tools?.mcp_server;
  const builtins = tools?.builtin_tools ?? [];

  const recentToolTraces = runs
    .flatMap((run) =>
      run.traces
        .filter((t) => t.tool_name)
        .map((t) => ({ ...t, runId: run.id }))
    )
    .slice(0, 15);

  return (
    <div className="space-y-6">
      {/* MCP Connection Banner */}
      <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Cpu className="h-4 w-4 text-indigo-400" />
              Model Context Protocol (MCP) Server
            </h2>
            <p className="text-xs text-slate-400">
              Standalone official MCP SDK server (<code className="text-sky-300">AegisMCP-Tools</code>)
              supporting <code className="text-slate-300">stdio</code> and{" "}
              <code className="text-slate-300">streamable-http</code> transports.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 font-mono">
              {mcp?.transport || "stdio"} · {mcp?.endpoint || "python -m mcp_server.server"}
            </span>
            {mcp?.connected ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Connected ({mcp.tools.length} tools)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-500/30 px-3 py-1 text-xs font-semibold text-rose-300">
                <XCircle className="h-3.5 w-3.5" />
                Disconnected
              </span>
            )}
          </div>
        </div>
        {mcp?.error && (
          <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            {mcp.error}
          </div>
        )}
      </div>

      {/* MCP Tools Grid */}
      <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white">
          MCP Server Tools ({mcp?.tools.length ?? 0})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(mcp?.tools ?? []).map((tool) => (
            <div
              key={tool.name}
              className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-indigo-300 font-mono">
                  {tool.name}
                </span>
                <div className="flex items-center gap-1.5">
                  {tool.requires_approval && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-300 uppercase">
                      <ShieldAlert className="h-3 w-3" />
                      HITL
                    </span>
                  )}
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 uppercase">
                    {tool.risk_level} risk
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{tool.description}</p>
              <details>
                <summary className="text-[11px] text-slate-500 cursor-pointer hover:text-slate-300">
                  View JSON Input Schema
                </summary>
                <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-slate-900 p-2.5 text-[11px] text-slate-300">
                  {JSON.stringify(tool.input_schema, null, 2)}
                </pre>
              </details>
            </div>
          ))}
        </div>
      </div>

      {/* Built-in Tools Grid */}
      <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Wrench className="h-4 w-4 text-sky-400" />
          Built-in Pydantic Tools ({builtins.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {builtins.map((tool) => (
            <div
              key={tool.name}
              className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-sky-300 font-mono">
                  {tool.name}
                </span>
                <div className="flex items-center gap-1.5">
                  {tool.requires_approval && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-300 uppercase">
                      <ShieldAlert className="h-3 w-3" />
                      HITL
                    </span>
                  )}
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 uppercase">
                    {tool.risk_level} risk
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{tool.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Tool Activity */}
      <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Activity className="h-4 w-4 text-emerald-400" />
          Recent Tool Invocation Activity
        </h3>
        {recentToolTraces.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            No tool invocations recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {recentToolTraces.map((tr) => (
              <div
                key={tr.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300 uppercase">
                    {tr.tool_source}
                  </span>
                  <span className="font-mono text-sky-300">{tr.tool_name}</span>
                  <span className="text-slate-400">— {tr.summary}</span>
                </div>
                <span className="text-[11px] text-slate-500 font-mono">
                  {tr.latency_ms} ms
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
