"use client";

import { useState } from "react";
import { CalendarClock, Pause, Play, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { ScheduledJob } from "@/lib/types";

interface Props {
  jobs: ScheduledJob[];
  onCreateJob: (payload: {
    name: string;
    objective: string;
    interval_seconds: number;
    cron_label: string;
  }) => Promise<void>;
  onTriggerJob: (id: string) => Promise<void>;
  onUpdateState: (id: string, action: "pause" | "resume" | "cancel") => Promise<void>;
  isBusy: boolean;
}

const INTERVAL_PRESETS = [
  { label: "Every 1 minute", seconds: 60 },
  { label: "Every 5 minutes", seconds: 300 },
  { label: "Hourly", seconds: 3600 },
  { label: "Daily", seconds: 86400 },
];

export default function ScheduledJobsPanel({
  jobs,
  onCreateJob,
  onTriggerJob,
  onUpdateState,
  isBusy,
}: Props) {
  const [name, setName] = useState("Hourly Compliance & MCP Audit");
  const [objective, setObjective] = useState(
    "Search MCP knowledge base for secrets hygiene and verify production compliance policy"
  );
  const [intervalSeconds, setIntervalSeconds] = useState(3600);
  const [cronLabel, setCronLabel] = useState("Hourly");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !objective.trim() || isBusy) return;
    await onCreateJob({
      name: name.trim(),
      objective: objective.trim(),
      interval_seconds: intervalSeconds,
      cron_label: cronLabel,
    });
  }

  return (
    <div className="space-y-6">
      {/* Create Scheduled Job */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-emerald-400" />
            Create Recurring Scheduled Job
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Jobs persist in the database with duplicate-execution locks, retry tracking, and
            full AgentRun history.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Job Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Cadence</label>
            <div className="flex flex-wrap gap-2">
              {INTERVAL_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setIntervalSeconds(p.seconds);
                    setCronLabel(p.label);
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs transition cursor-pointer ${
                    intervalSeconds === p.seconds
                      ? "border-sky-500 bg-sky-500/15 text-sky-300"
                      : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">Agent Objective</label>
          <textarea
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            rows={2}
            className="w-full rounded-xl border border-slate-700 bg-slate-950/70 p-3 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isBusy || name.trim().length < 3 || objective.trim().length < 5}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create Scheduled Job
          </button>
        </div>
      </form>

      {/* Jobs List */}
      <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white">
          Configured Jobs ({jobs.length})
        </h3>
        {jobs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
            No scheduled jobs yet. Create one above and click &ldquo;Trigger Now&rdquo; to
            observe execution.
          </div>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">{job.name}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase ${
                          job.status === "active"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : job.status === "paused"
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-slate-700 text-slate-300"
                        }`}
                      >
                        {job.status}
                      </span>
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                        {job.cron_label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{job.objective}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {job.status !== "cancelled" && (
                      <button
                        disabled={isBusy || job.is_running}
                        onClick={() => onTriggerJob(job.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Trigger Now
                      </button>
                    )}
                    {job.status === "active" && (
                      <button
                        disabled={isBusy}
                        onClick={() => onUpdateState(job.id, "pause")}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        Pause
                      </button>
                    )}
                    {job.status === "paused" && (
                      <button
                        disabled={isBusy}
                        onClick={() => onUpdateState(job.id, "resume")}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Resume
                      </button>
                    )}
                    {job.status !== "cancelled" && (
                      <button
                        disabled={isBusy}
                        onClick={() => onUpdateState(job.id, "cancel")}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                  <span>Runs: {job.run_count}</span>
                  <span>
                    Retries: {job.retry_count}/{job.max_retries}
                  </span>
                  {job.last_run_id && (
                    <span className="font-mono text-slate-400">
                      Last Run: {job.last_run_id.slice(0, 8)}...
                    </span>
                  )}
                  {job.last_error && (
                    <span className="text-rose-400">Error: {job.last_error}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
