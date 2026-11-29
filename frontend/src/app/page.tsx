"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Bot,
  CalendarClock,
  Cpu,
  LayoutDashboard,
  RefreshCw,
  Settings2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import AgentWorkspace from "@/components/AgentWorkspace";
import ApprovalCenter from "@/components/ApprovalCenter";
import McpAndToolsPanel from "@/components/McpAndToolsPanel";
import OverviewDashboard from "@/components/OverviewDashboard";
import ScheduledJobsPanel from "@/components/ScheduledJobsPanel";
import SettingsAndAuditPanel from "@/components/SettingsAndAuditPanel";
import { api } from "@/lib/api";
import type {
  AgentRun,
  ApprovalRequest,
  AuditLogEntry,
  ScheduledJob,
  SystemStatus,
  ToolsResponse,
} from "@/lib/types";

type TabId = "overview" | "workspace" | "approvals" | "mcp" | "jobs" | "settings";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [tools, setTools] = useState<ToolsResponse | null>(null);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [selectedRun, setSelectedRun] = useState<AgentRun | null>(null);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [jobs, setJobs] = useState<ScheduledJob[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [loading, setLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    try {
      setError(null);
      const [sysData, toolsData, runsData, approvalsData, jobsData, auditData] =
        await Promise.all([
          api.getStatus(),
          api.getTools(),
          api.listRuns(),
          api.listApprovals(),
          api.listJobs(),
          api.listAudit(),
        ]);
      setStatus(sysData);
      setTools(toolsData);
      setRuns(runsData);
      setApprovals(approvalsData);
      setJobs(jobsData);
      setAuditLogs(auditData);
      setSelectedRun((prev) => {
        if (!prev) return runsData[0] ?? null;
        return runsData.find((r) => r.id === prev.id) ?? runsData[0] ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect to AegisMCP API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  async function handleStartRun(objective: string, maxIterations: number) {
    setIsBusy(true);
    setError(null);
    try {
      const run = await api.createRun(objective, maxIterations);
      setSelectedRun(run);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Agent run failed.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDecideApproval(
    id: string,
    decision: "approve" | "reject",
    note: string
  ) {
    setIsBusy(true);
    setError(null);
    try {
      const updatedRun = await api.decideApproval(id, decision, note);
      setSelectedRun(updatedRun);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval decision failed.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleCreateJob(payload: {
    name: string;
    objective: string;
    interval_seconds: number;
    cron_label: string;
  }) {
    setIsBusy(true);
    setError(null);
    try {
      await api.createJob(payload);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create scheduled job.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleTriggerJob(id: string) {
    setIsBusy(true);
    setError(null);
    try {
      const run = await api.triggerJob(id);
      setSelectedRun(run);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to trigger scheduled job.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleUpdateJobState(id: string, action: "pause" | "resume" | "cancel") {
    setIsBusy(true);
    setError(null);
    try {
      await api.updateJobState(id, action);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update job state.");
    } finally {
      setIsBusy(false);
    }
  }

  const pendingApprovalsCount = approvals.filter((a) => a.status === "pending").length;

  const navItems: { id: TabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "workspace", label: "Agent Workspace", icon: <Bot className="h-4 w-4" /> },
    {
      id: "approvals",
      label: "Approval Center",
      icon: <ShieldAlert className="h-4 w-4" />,
      badge: pendingApprovalsCount,
    },
    { id: "mcp", label: "MCP & Tools", icon: <Cpu className="h-4 w-4" /> },
    { id: "jobs", label: "Scheduled Jobs", icon: <CalendarClock className="h-4 w-4" /> },
    { id: "settings", label: "Settings & Audit", icon: <Settings2 className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#070b14]/85 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <ShieldCheck className="h-5 w-5 text-slate-950" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-white">AegisMCP</span>
              <span className="hidden sm:inline-block ml-2 rounded-md bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 uppercase">
                {status?.llm_mode === "live" ? "Live LLM" : "Demo Mode"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/70 px-3 py-1 text-xs text-slate-300">
              <span
                className={`h-2 w-2 rounded-full ${
                  status?.mcp_connected ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              MCP: {status?.mcp_connected ? `${status.mcp_tool_count} tools` : "Connecting..."}
            </span>
            <button
              onClick={() => void refreshAll()}
              disabled={loading || isBusy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-white transition cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex gap-1 overflow-x-auto pb-2">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent"
                }`}
              >
                {item.icon}
                {item.label}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-bold text-slate-950">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => setError(null)}
              className="text-rose-300 hover:text-white underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === "overview" && (
          <OverviewDashboard status={status} runs={runs} onNavigate={setActiveTab} />
        )}
        {activeTab === "workspace" && (
          <AgentWorkspace
            runs={runs}
            selectedRun={selectedRun}
            onSelectRun={setSelectedRun}
            onStartRun={handleStartRun}
            isRunning={isBusy}
          />
        )}
        {activeTab === "approvals" && (
          <ApprovalCenter
            approvals={approvals}
            onDecide={handleDecideApproval}
            isBusy={isBusy}
          />
        )}
        {activeTab === "mcp" && <McpAndToolsPanel tools={tools} runs={runs} />}
        {activeTab === "jobs" && (
          <ScheduledJobsPanel
            jobs={jobs}
            onCreateJob={handleCreateJob}
            onTriggerJob={handleTriggerJob}
            onUpdateState={handleUpdateJobState}
            isBusy={isBusy}
          />
        )}
        {activeTab === "settings" && (
          <SettingsAndAuditPanel
            status={status}
            auditLogs={auditLogs}
            onRefresh={refreshAll}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-4 text-center text-xs text-slate-500">
        AegisMCP · Built by Pavitra Gangwar for HomingoLearn Capstone (AI Agent + MCP Server)
      </footer>
    </div>
  );
}
