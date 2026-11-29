export interface AgentOutput {
  summary: string;
  findings: string[];
  actions_taken: string[];
  recommendations: string[];
  confidence: number;
}

export interface ExecutionTrace {
  id: string;
  step_number: number;
  phase: string;
  tool_name: string | null;
  tool_source: string | null;
  summary: string;
  payload: unknown;
  latency_ms: number;
  created_at: string;
}

export interface ApprovalRequest {
  id: string;
  run_id: string;
  tool_name: string;
  tool_source: string;
  action_summary: string;
  arguments: Record<string, unknown>;
  risk_level: string;
  status: string;
  reviewer_note: string | null;
  decided_by: string | null;
  created_at: string;
  decided_at: string | null;
}

export interface AgentRun {
  id: string;
  objective: string;
  status: string;
  mode: string;
  model_name: string;
  iteration_count: number;
  max_iterations: number;
  final_output: AgentOutput | null;
  error_message: string | null;
  reviewer_status: string | null;
  reviewer_score: number | null;
  reviewer_feedback: string | null;
  reviewer_mode: string | null;
  qa_attempts: number;
  scheduled_job_id: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  traces: ExecutionTrace[];
  approvals: ApprovalRequest[];
}

export interface ScheduledJob {
  id: string;
  name: string;
  objective: string;
  interval_seconds: number;
  cron_label: string;
  status: string;
  is_running: boolean;
  retry_count: number;
  max_retries: number;
  run_count: number;
  last_run_id: string | null;
  last_error: string | null;
  last_run_at: string | null;
  next_run_at: string | null;
  created_at: string;
}

export interface SystemStatus {
  app_name: string;
  environment: string;
  llm_mode: string;
  llm_provider: string;
  llm_model: string;
  reviewer_mode: string;
  mcp_connected: boolean;
  mcp_transport: string;
  mcp_tool_count: number;
  builtin_tool_count: number;
  total_runs: number;
  pending_approvals: number;
  active_jobs: number;
  scheduler_enabled: boolean;
  auth_required: boolean;
}

export interface ToolInfo {
  name: string;
  description: string;
  source: string;
  input_schema: Record<string, unknown>;
  requires_approval: boolean;
  risk_level: string;
}

export interface ToolsResponse {
  builtin_tools: ToolInfo[];
  mcp_server: {
    connected: boolean;
    transport: string;
    endpoint: string;
    error?: string;
    tools: ToolInfo[];
  };
}

export interface AuditLogEntry {
  id: string;
  event_type: string;
  actor: string;
  target_id: string;
  details: Record<string, unknown>;
  created_at: string;
}
