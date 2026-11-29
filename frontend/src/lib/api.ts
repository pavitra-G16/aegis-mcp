import type {
  AgentRun,
  ApprovalRequest,
  AuditLogEntry,
  ScheduledJob,
  SystemStatus,
  ToolsResponse,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

function getHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (typeof window !== "undefined") {
    const token = window.localStorage.getItem("aegis_admin_token");
    if (token) {
      headers["X-Aegis-Token"] = token;
    }
  }
  return headers;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...getHeaders(),
      ...(options?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getStatus: () => request<SystemStatus>("/api/system/status"),
  getTools: () => request<ToolsResponse>("/api/tools"),
  listRuns: () => request<AgentRun[]>("/api/runs"),
  getRun: (id: string) => request<AgentRun>(`/api/runs/${id}`),
  createRun: (objective: string, maxIterations = 6) =>
    request<AgentRun>("/api/runs", {
      method: "POST",
      body: JSON.stringify({ objective, max_iterations: maxIterations }),
    }),
  listApprovals: () => request<ApprovalRequest[]>("/api/approvals"),
  decideApproval: (
    id: string,
    decision: "approve" | "reject",
    note: string,
    decidedBy = "Pavitra Gangwar"
  ) =>
    request<AgentRun>(`/api/approvals/${id}/decide`, {
      method: "POST",
      body: JSON.stringify({ decision, note, decided_by: decidedBy }),
    }),
  listJobs: () => request<ScheduledJob[]>("/api/jobs"),
  createJob: (payload: {
    name: string;
    objective: string;
    interval_seconds: number;
    cron_label: string;
  }) =>
    request<ScheduledJob>("/api/jobs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  triggerJob: (id: string) =>
    request<AgentRun>(`/api/jobs/${id}/trigger`, { method: "POST" }),
  updateJobState: (id: string, action: "pause" | "resume" | "cancel") =>
    request<ScheduledJob>(`/api/jobs/${id}/${action}`, { method: "POST" }),
  listAudit: () => request<AuditLogEntry[]>("/api/audit"),
};
