"use client";

import {
  Activity,
  ArrowRight,
  Bot,
  CalendarClock,
  CheckCircle2,
  Cpu,
  Database,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { AgentRun, SystemStatus } from "@/lib/types";

interface Props {
  status: SystemStatus | null;
  runs: AgentRun[];
  onNavigate: (tab: "workspace" | "approvals" | "mcp" | "jobs" | "settings") => void;
}

const MODULES = [
  {
    num: "01",
    title: "Secrets & Config Hygiene",
    desc: "Pydantic fail-fast BaseSettings, .env.example, and regex secret log redaction.",
  },
  {
    num: "02",
    title: "Bounded Agent Loop",
    desc: "Iterative planner with max iterations, bounded retries, and step-by-step traces.",
  },
  {
    num: "03",
    title: "Typed Tool Use & Output",
    desc: "Pydantic-validated schemas, permission checks, and structured AgentOutput JSON.",
  },
  {
    num: "04",
    title: "HITL Approval Gate",
    desc: "Sensitive tools pause execution, persist idempotent requests, and resume on approval.",
  },
  {
    num: "05",
    title: "Official MCP Server",
    desc: "Standalone FastMCP server (stdio & streamable-http) with 4 typed governance tools.",
  },
  {
    num: "06",
    title: "QA Reviewer Gate",
    desc: "Independent 4-criteria scorer with retry feedback and deterministic QA fallback.",
  },
  {
    num: "07",
    title: "Persistent Scheduler",
    desc: "Recurring background jobs with is_running deduplication, retries, pause/resume/cancel.",
  },
  {
    num: "08",
    title: "Production Deployment",
    desc: "PostgreSQL/SQLite persistence, Alembic migrations, /health check, and CORS.",
  },
];

export default function OverviewDashboard({ status, runs, onNavigate }: Props) {
  const completedCount = runs.filter((r) => r.status === "completed").length;
  const awaitingCount = runs.filter((r) => r.status === "awaiting_approval").length;
  const failedOrRejected = runs.filter(
    (r) => r.status === "failed" || r.status === "rejected"
  ).length;

  const scoredRuns = runs.filter((r) => r.reviewer_score !== null);
  const avgQaScore =
    scoredRuns.length > 0
      ? Math.round(
          scoredRuns.reduce((acc, r) => acc + (r.reviewer_score ?? 0), 0) /
            scoredRuns.length
        )
      : null;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0f1a33] via-[#0e1424] to-[#090d18] p-6 sm:p-8 shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              Homingo Capstone — AI Agent + MCP Server
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              AegisMCP: Governed Autonomous Agent &amp; MCP Platform
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Execute bounded multi-step AI agent loops connected to a live{" "}
              <span className="text-sky-300 font-medium">Model Context Protocol (MCP)</span>{" "}
              server, enforce Human-in-the-Loop approvals for high-risk actions, gate outputs
              through an independent QA Reviewer, and automate recurring governance jobs.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={() => onNavigate("workspace")}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
              >
                Launch Agent Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onNavigate("mcp")}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-sky-500/50 transition cursor-pointer"
              >
                <Cpu className="h-4 w-4 text-sky-400" />
                Inspect MCP Server
              </button>
            </div>
          </div>

          {/* Live Mode / Demo Mode Card */}
          <div className="lg:w-80 rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Runtime Mode
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                  status?.llm_mode === "live"
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                }`}
              >
                {status?.llm_mode === "live" ? "Live LLM" : "Demo Mode"}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {status?.llm_mode === "live"
                ? `Connected to ${status.llm_provider} (${status.llm_model}) with real tool invocation.`
                : "Running deterministic demo planner without external LLM API charges. MCP tools, HITL gates, QA scoring, and database persistence are 100% live."}
            </p>
            <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
              <span>Reviewer: {status?.reviewer_mode || "deterministic_qa"}</span>
              <span>Transport: {status?.mcp_transport || "stdio"}</span>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Total Agent Runs</span>
            <Bot className="h-4 w-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold text-white">{status?.total_runs ?? runs.length}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            {completedCount} completed · {failedOrRejected} halted
          </p>
        </div>

        <div
          onClick={() => onNavigate("mcp")}
          className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 hover:border-slate-700 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>MCP Server Status</span>
            <Cpu className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-bold text-white flex items-center gap-2">
            {status?.mcp_connected ? "Connected" : "Offline"}
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                status?.mcp_connected ? "bg-emerald-400" : "bg-rose-400"
              }`}
            />
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {status?.mcp_tool_count ?? 0} MCP + {status?.builtin_tool_count ?? 0} built-in tools
          </p>
        </div>

        <div
          onClick={() => onNavigate("approvals")}
          className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 hover:border-slate-700 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Pending Approvals</span>
            <ShieldAlert className="h-4 w-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white">
            {status?.pending_approvals ?? awaitingCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            HITL pause &amp; resume governance
          </p>
        </div>

        <div
          onClick={() => onNavigate("jobs")}
          className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 hover:border-slate-700 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Active Scheduled Jobs</span>
            <CalendarClock className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-white">{status?.active_jobs ?? 0}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            {avgQaScore !== null ? `Avg QA Score: ${avgQaScore}/100` : "No QA scores recorded yet"}
          </p>
        </div>
      </section>

      {/* Run Outcome Breakdown & 8 Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="h-4 w-4 text-sky-400" />
              Execution Telemetry
            </h2>
            <span className="text-xs text-slate-500">Live DB counts</span>
          </div>

          {runs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
              No runs recorded yet. Launch a task in the Agent Workspace to populate telemetry.
            </div>
          ) : (
            <div className="space-y-3">
              {[
                {
                  label: "Completed & QA Passed",
                  count: completedCount,
                  color: "bg-emerald-500",
                },
                {
                  label: "Awaiting HITL Approval",
                  count: awaitingCount,
                  color: "bg-amber-500",
                },
                {
                  label: "Rejected / Failed",
                  count: failedOrRejected,
                  color: "bg-rose-500",
                },
              ].map((bar) => {
                const pct = runs.length > 0 ? Math.round((bar.count / runs.length) * 100) : 0;
                return (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">{bar.label}</span>
                      <span className="text-slate-400 font-mono">
                        {bar.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${bar.color} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-3">
              <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                <Database className="h-3.5 w-3.5 text-sky-400" />
                Persistence
              </div>
              <p className="font-medium text-slate-200">SQLAlchemy + Alembic</p>
            </div>
            <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-3">
              <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                <Lock className="h-3.5 w-3.5 text-emerald-400" />
                Auth Guard
              </div>
              <p className="font-medium text-slate-200">
                {status?.auth_required ? "Token Enforced" : "Open Local/Demo"}
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              All 8 Homingo Course Modules Implemented
            </h2>
            <span className="text-xs text-emerald-400 font-medium">8 / 8 Active</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MODULES.map((m) => (
              <div
                key={m.num}
                className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3 flex items-start gap-3"
              >
                <span className="rounded-lg bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 text-[11px] font-mono font-semibold text-sky-300">
                  {m.num}
                </span>
                <div>
                  <p className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    {m.title}
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                    {m.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
