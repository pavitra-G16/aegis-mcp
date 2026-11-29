"use client";

import { useEffect, useState } from "react";
import { KeyRound, ScrollText, Settings2, ShieldCheck } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";
import type { AuditLogEntry, SystemStatus } from "@/lib/types";

interface Props {
  status: SystemStatus | null;
  auditLogs: AuditLogEntry[];
  onRefresh: () => Promise<void>;
}

export default function SettingsAndAuditPanel({ status, auditLogs, onRefresh }: Props) {
  const [token, setToken] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setToken(window.localStorage.getItem("aegis_admin_token") || "");
    }
  }, []);

  function saveToken(e: React.FormEvent) {
    e.preventDefault();
    if (typeof window !== "undefined") {
      if (token.trim()) {
        window.localStorage.setItem("aegis_admin_token", token.trim());
      } else {
        window.localStorage.removeItem("aegis_admin_token");
      }
      setSavedMsg("Admin token updated in browser session.");
      setTimeout(() => setSavedMsg(""), 3000);
      void onRefresh();
    }
  }

  return (
    <div className="space-y-6">
      {/* Runtime Settings Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 space-y-4">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-sky-400" />
            Runtime Environment
          </h2>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <dt className="text-slate-500">Environment</dt>
              <dd className="text-slate-200 font-medium mt-0.5">
                {status?.environment || "unknown"}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <dt className="text-slate-500">API Endpoint</dt>
              <dd className="text-sky-300 font-mono mt-0.5 truncate" title={API_BASE_URL}>
                {API_BASE_URL}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <dt className="text-slate-500">LLM Provider / Model</dt>
              <dd className="text-slate-200 font-medium mt-0.5">
                {status?.llm_provider} · {status?.llm_model}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <dt className="text-slate-500">QA Reviewer Mode</dt>
              <dd className="text-slate-200 font-medium mt-0.5">
                {status?.reviewer_mode || "deterministic_qa"}
              </dd>
            </div>
          </dl>
        </div>

        {/* Optional Admin Token */}
        <form
          onSubmit={saveToken}
          className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-amber-400" />
              Operator Authentication
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {status?.auth_required
                ? "This deployment enforces X-Aegis-Token for mutating endpoints."
                : "Admin token is optional in this environment. Set one here if configured on the backend."}
            </p>
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Enter X-Aegis-Token..."
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
            >
              Save
            </button>
          </div>
          {savedMsg && (
            <p className="text-xs text-emerald-400 flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              {savedMsg}
            </p>
          )}
        </form>
      </div>

      {/* Security & Governance Audit Log */}
      <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <ScrollText className="h-4 w-4 text-indigo-400" />
          Security &amp; Governance Audit Log ({auditLogs.length})
        </h3>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No audit events recorded yet.
          </p>
        ) : (
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {auditLogs.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs flex flex-wrap items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[10px] font-semibold text-indigo-300 uppercase">
                      {entry.event_type}
                    </span>
                    <span className="text-slate-300 font-medium">{entry.actor}</span>
                    <span className="text-slate-500 font-mono">
                      target:{entry.target_id.slice(0, 8)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {JSON.stringify(entry.details)}
                  </p>
                </div>
                <span className="text-[11px] text-slate-500">
                  {new Date(entry.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
