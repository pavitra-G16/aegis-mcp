"use client";

import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Play,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { AgentRun } from "@/lib/types";

interface Props {
  runs: AgentRun[];
  selectedRun: AgentRun | null;
  onSelectRun: (run: AgentRun) => void;
  onStartRun: (objective: string, maxIterations: number) => Promise<void>;
  isRunning: boolean;
}

const PRESET_OBJECTIVES = [
  {
    label: "Release Audit + HITL Manifest",
    text: "Audit production release readiness using MCP tools and publish deployment manifest",
  },
  {
    label: "Compliance & Knowledge Scan",
    text: "Search MCP knowledge base for secrets hygiene and verify production compliance policy",
  },
  {
    label: "Incident Dispatch (HITL)",
    text: "Analyze workspace metrics and publish an incident report for review",
  },
];

function statusBadge(status: string) {
  const styles: Record<string, string> = {
    completed: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    awaiting_approval: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    running: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    rejected: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    failed: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        styles[status] || "bg-slate-700/40 text-slate-300 border-slate-600"
      }`}
    >
      {status.replace("_", " ")}
    </span>
  );
}

export default function AgentWorkspace({
  runs,
  selectedRun,
  onSelectRun,
  onStartRun,
  isRunning,
}: Props) {
  const [objective, setObjective] = useState(PRESET_OBJECTIVES[0].text);
  const [maxIterations, setMaxIterations] = useState(6);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!objective.trim() || isRunning) return;
    await onStartRun(objective.trim(), maxIterations);
  }

  return (
    <div className="space-y-6">
      {/* Objective Launcher */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 shadow-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-sky-400" />
              Agent Workspace
            </h2>
            <p className="text-xs text-slate-400">
              Launch a bounded autonomous loop with live MCP tools, HITL approval gates, and QA review.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESET_OBJECTIVES.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setObjective(preset.text)}
                className="rounded-lg border border-slate-700/80 bg-slate-900/70 px-2.5 py-1 text-xs text-slate-300 hover:border-sky-500/50 hover:text-sky-300 transition"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          rows={3}
          placeholder="Describe an operational, security, or release-readiness objective..."
          className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 p-3.5 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <label className="flex items-center gap-2">
              Max iterations:
              <input
                type="number"
                min={1}
                max={15}
                value={maxIterations}
                onChange={(e) => setMaxIterations(Number(e.target.value) || 6)}
                className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={isRunning || objective.trim().length < 5}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50 transition cursor-pointer"
          >
            <Play className="h-4 w-4" />
            {isRunning ? "Executing Agent Loop..." : "Run Agent Task"}
          </button>
        </div>
      </form>

      {/* Main Split: History Sidebar + Execution Monitor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Run History List */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-4">
          <h3 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400" />
            Execution History ({runs.length})
          </h3>
          {runs.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No runs yet. Launch an objective above to observe the agent loop.
            </p>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {runs.map((run) => {
                const active = selectedRun?.id === run.id;
                return (
                  <button
                    key={run.id}
                    onClick={() => onSelectRun(run)}
                    className={`w-full text-left rounded-xl border p-3 transition cursor-pointer ${
                      active
                        ? "border-sky-500/60 bg-sky-500/10"
                        : "border-slate-800 bg-slate-950/50 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      {statusBadge(run.status)}
                      <span className="text-[11px] text-slate-500 uppercase">
                        {run.mode}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-200 line-clamp-2">
                      {run.objective}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{run.traces.length} traces</span>
                      {run.reviewer_score !== null && (
                        <span className="text-emerald-400">
                          QA {run.reviewer_score}/100
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Execution Monitor & Structured Results */}
        <div className="lg:col-span-8 space-y-5">
          {!selectedRun ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0e1424]/50 p-12 text-center text-sm text-slate-500">
              Select an execution run or start a new task to inspect traces, MCP tool calls, and QA results.
            </div>
          ) : (
            <>
              {/* Run Header */}
              <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      {statusBadge(selectedRun.status)}
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                        {selectedRun.model_name}
                      </span>
                      <span className="text-xs text-slate-500">
                        Iterations: {selectedRun.iteration_count}/{selectedRun.max_iterations}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-white">
                      {selectedRun.objective}
                    </p>
                  </div>
                </div>

                {selectedRun.status === "awaiting_approval" && (
                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                    <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                    <span>
                      Execution paused for Human-in-the-Loop approval. Open the{" "}
                      <strong>Approval Center</strong> tab to approve or reject the sensitive action.
                    </span>
                  </div>
                )}

                {selectedRun.error_message && (
                  <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                    {selectedRun.error_message}
                  </div>
                )}
              </div>

              {/* QA Reviewer Gate Card */}
              {selectedRun.reviewer_status && (
                <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      Independent QA Reviewer Gate
                    </h4>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                        {selectedRun.reviewer_mode === "live_llm"
                          ? "Secondary Reviewer LLM"
                          : "Deterministic QA Fallback"}
                      </span>
                      <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                        {selectedRun.reviewer_status.toUpperCase()} ({selectedRun.reviewer_score ?? 0}/100)
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300">{selectedRun.reviewer_feedback}</p>
                </div>
              )}

              {/* Structured Final Output */}
              {selectedRun.final_output && (
                <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-sky-400" />
                      Structured Output
                    </h4>
                    <span className="text-xs text-slate-400">
                      Confidence: {Math.round(selectedRun.final_output.confidence * 100)}%
                    </span>
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {selectedRun.final_output.summary}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                      <p className="font-semibold text-slate-300 mb-2">Verified Actions</p>
                      <ul className="space-y-1 text-slate-400 list-disc list-inside">
                        {selectedRun.final_output.actions_taken.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                      <p className="font-semibold text-slate-300 mb-2">Recommendations</p>
                      <ul className="space-y-1 text-slate-400 list-disc list-inside">
                        {selectedRun.final_output.recommendations.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Execution Trace Timeline */}
              <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5">
                <h4 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-sky-400" />
                  Execution Trace Timeline ({selectedRun.traces.length} steps)
                </h4>
                <div className="space-y-3">
                  {selectedRun.traces.map((trace) => (
                    <div
                      key={trace.id}
                      className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-slate-500">
                            #{trace.step_number}
                          </span>
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-sky-300 uppercase">
                            {trace.phase}
                          </span>
                          {trace.tool_name && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[11px] text-indigo-300">
                              {trace.tool_source === "mcp" ? (
                                <Cpu className="h-3 w-3" />
                              ) : (
                                <Wrench className="h-3 w-3" />
                              )}
                              {trace.tool_source?.toUpperCase()}: {trace.tool_name}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {trace.latency_ms} ms
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{trace.summary}</p>
                      {trace.payload !== null && trace.payload !== undefined && (
                        <details className="mt-2">
                          <summary className="text-[11px] text-slate-500 cursor-pointer hover:text-slate-300">
                            Inspect JSON payload
                          </summary>
                          <pre className="mt-1.5 max-h-44 overflow-auto rounded-lg bg-slate-900 p-2.5 text-[11px] text-slate-300">
                            {JSON.stringify(trace.payload, null, 2)}
                          </pre>
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
