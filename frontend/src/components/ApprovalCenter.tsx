"use client";

import { useState } from "react";
import { Check, ShieldAlert, X } from "lucide-react";
import type { ApprovalRequest } from "@/lib/types";

interface Props {
  approvals: ApprovalRequest[];
  onDecide: (id: string, decision: "approve" | "reject", note: string) => Promise<void>;
  isBusy: boolean;
}

export default function ApprovalCenter({ approvals, onDecide, isBusy }: Props) {
  const [notes, setNotes] = useState<Record<string, string>>({});

  const pending = approvals.filter((a) => a.status === "pending");
  const resolved = approvals.filter((a) => a.status !== "pending");

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-400" />
          Pending Human-in-the-Loop Approvals ({pending.length})
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Sensitive built-in and MCP actions pause automatically until explicitly approved or rejected.
        </p>

        {pending.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
            No pending approval requests. Run an objective that triggers{" "}
            <code>mcp_deployment_manifest_publish</code> or{" "}
            <code>incident_report_publisher</code> to test HITL pause &amp; resume.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {pending.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-300 uppercase">
                      {item.risk_level} risk
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {item.tool_name}
                    </span>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 uppercase">
                      {item.tool_source}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Run: {item.run_id.slice(0, 8)}...
                  </span>
                </div>

                <p className="text-xs text-slate-300">{item.action_summary}</p>
                <pre className="rounded-lg bg-slate-950/80 p-3 text-[11px] text-slate-300 overflow-x-auto">
                  {JSON.stringify(item.arguments, null, 2)}
                </pre>

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={notes[item.id] || ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Optional reviewer note..."
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    disabled={isBusy}
                    onClick={() =>
                      onDecide(item.id, "approve", notes[item.id] || "Approved via AegisMCP")
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve &amp; Resume
                  </button>
                  <button
                    disabled={isBusy}
                    onClick={() =>
                      onDecide(item.id, "reject", notes[item.id] || "Rejected by reviewer")
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 px-3.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/30 disabled:opacity-50 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit History of Resolved Approvals */}
      <div className="rounded-2xl border border-slate-800 bg-[#0e1424]/90 p-5">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">
          Approval Audit History ({resolved.length})
        </h3>
        {resolved.length === 0 ? (
          <p className="text-xs text-slate-500">No resolved approvals yet.</p>
        ) : (
          <div className="space-y-2">
            {resolved.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-200">{item.tool_name}</span>
                  <span className="ml-2 text-slate-500">by {item.decided_by || "reviewer"}</span>
                  {item.reviewer_note && (
                    <p className="text-slate-400 mt-0.5">{item.reviewer_note}</p>
                  )}
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase ${
                    item.status === "approved"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
