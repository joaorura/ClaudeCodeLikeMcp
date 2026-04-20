export type ExecutionMode = "sync" | "async";

export type JobStatus =
  | "queued"
  | "running"
  | "waiting_for_confirmation"
  | "completed"
  | "failed"
  | "cancelled";

export type CliEngine = "openclaude" | "claude";

export interface ModelPreset {
  provider: string;
  model: string;
  description: string;
}

export interface ServerConfig {
  openclaudeCommand: string;
  claudeCommand: string;
  cliEngine: CliEngine;
  defaultProvider?: string;
  defaultModel?: string;
  modelPresets: Record<string, ModelPreset>;
}

export interface PendingAction {
  requestId: string;
  toolName: string;
  summary: string;
  raw: unknown;
}

export type JobActivity =
  | { type: "thinking"; detail?: string }
  | { type: "using_tool"; detail?: string }
  | { type: "completed" }
  | { type: "error"; detail?: string };

export interface JobRecord {
  id: string;
  sessionId: string;
  mode: ExecutionMode;
  status: JobStatus;
  prompt: string;
  workingDirectory?: string;
  createdAt: string;
  updatedAt: string;
  resultText?: string;
  errorMessage?: string;
  pendingAction?: PendingAction;
  pid?: number;
  lastActivity?: JobActivity;
}

export interface SessionRecord {
  id: string;
  lastJobId?: string;
  updatedAt: string;
}

export interface PersistedState {
  jobs: Record<string, JobRecord>;
  sessions: Record<string, SessionRecord>;
}

export interface DoctorReport {
  status: "ok" | "openclaude_not_found" | "openclaude_not_healthy";
  command: string;
  engine: CliEngine;
  detail: string;
  helpUrl: string;
}

export type OpenClaudeStreamEvent =
  | { kind: "session"; sessionId: string }
  | { kind: "preview"; text: string }
  | {
      kind: "permission";
      requestId: string;
      toolUseId: string;
      toolName: string;
      summary: string;
      raw: unknown;
    }
  | { kind: "result"; sessionId?: string; resultText: string; raw: unknown }
  | { kind: "error"; message: string; raw: unknown };
