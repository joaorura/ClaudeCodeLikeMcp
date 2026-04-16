import type { CliEngine } from "../types.js";

export interface SyncArgsInput {
  prompt: string;
  engine: CliEngine;
  sessionId?: string;
  resume?: string;
  provider?: string;
  model?: string;
}

export interface AsyncArgsInput extends Omit<SyncArgsInput, "prompt"> {
  prompt?: string;
  permissionMode?: "default" | "acceptEdits";
}

export function buildSyncArgs(input: SyncArgsInput): string[] {
  const args = ["--bare", "--print", "--output-format", "json", input.prompt];

  if (input.resume) {
    args.push("--resume", input.resume);
  } else if (input.sessionId) {
    args.push("--session-id", input.sessionId);
  }

  if (input.engine === "claude" && input.provider) {
    args.push("--provider", input.provider);
  }

  if (input.engine === "claude" && input.model) {
    args.push("--model", input.model);
  }

  return args;
}

export function buildAsyncArgs(input: AsyncArgsInput): string[] {
  const args = [
    "--bare",
    "--print",
    "--input-format",
    "stream-json",
    "--output-format",
    "stream-json",
    "--verbose"
  ];

  if (input.engine === "openclaude") {
    args.push("--input-format", "stream-json");
  }

  if (input.resume) {
    args.push("--resume", input.resume);
  } else if (input.sessionId) {
    args.push("--session-id", input.sessionId);
  }

  if (input.engine === "claude" && input.provider) {
    args.push("--provider", input.provider);
  }

  if (input.engine === "claude" && input.model) {
    args.push("--model", input.model);
  }

  if (input.permissionMode) {
    args.push("--permission-mode", input.permissionMode);
  }

  return args;
}

export function createUserPromptLine(prompt: string, sessionId: string): string {
  return `${JSON.stringify({
    type: "user",
    session_id: sessionId,
    message: {
      role: "user",
      content: prompt
    },
    parent_tool_use_id: null
  })}\n`;
}

export function createPermissionResponseLine(
  engine: CliEngine,
  requestId: string,
  toolUseId: string,
  decision: "allow" | "deny",
  message = "Denied by MCP caller"
): string {
  if (engine === "claude") {
    return `${JSON.stringify({
      type: "permission_response",
      request_id: requestId,
      approved: decision === "allow"
    })}\n`;
  }

  const payload =
    decision === "allow"
      ? { behavior: "allow", updatedInput: {}, toolUseID: toolUseId }
      : { behavior: "deny", message, interrupt: false, toolUseID: toolUseId };

  return `${JSON.stringify({
    type: "control_response",
    subtype: "success",
    request_id: requestId,
    payload
  })}\n`;
}

export function createInterruptLine(): string {
  return `${JSON.stringify({
    type: "control_request",
    subtype: "interrupt"
  })}\n`;
}
