import type { OpenClaudeStreamEvent, CliEngine } from "../types.js";

export function createOpenClaudeStreamParser(
  engine: CliEngine,
  onEvent: (event: OpenClaudeStreamEvent) => void
) {
  let buffer = "";

  function handleLine(line: string): void {
    const trimmed = line.trim();
    if (!trimmed) return;

    // Se a linha não começar com {, ignore (provavelmente banner ASCII ou warnings)
    if (!trimmed.startsWith("{")) return;

    let raw: any;
    try {
      raw = JSON.parse(trimmed);
    } catch (e) {
      // Se começou com { mas falhou o parse, aí sim reportamos erro
      onEvent({
        kind: "error",
        message: `Failed to parse stream JSON: ${e instanceof Error ? e.message : String(e)}`,
        raw: trimmed
      });
      return;
    }

    // Session Tracking
    if (
      (engine === "openclaude" && raw.type === "system" && raw.subtype === "session_state_changed" && raw.session_id) ||
      (engine === "claude" && raw.type === "init" && raw.session_id)
    ) {
      onEvent({ kind: "session", sessionId: raw.session_id });
      return;
    }

    // Permission Requests
    if (engine === "openclaude" && raw.type === "control_request" && raw.subtype === "can_use_tool") {
      onEvent({
        kind: "permission",
        requestId: raw.request_id,
        toolUseId: raw.tool_use_id,
        toolName: raw.tool_name,
        summary: raw.tool_input?.command ?? raw.tool_name,
        raw
      });
      return;
    }
    if (engine === "claude" && raw.type === "permission_request") {
      onEvent({
        kind: "permission",
        requestId: raw.request_id,
        toolUseId: raw.request_id,
        toolName: raw.tool,
        summary: raw.parameters?.command ?? raw.tool,
        raw
      });
      return;
    }

    // Preview / Text
    if (raw.type === "assistant" && typeof raw.text === "string") {
      onEvent({ kind: "preview", text: raw.text });
      return;
    }
    if (engine === "claude" && raw.type === "message" && raw.content?.[0]?.text) {
      onEvent({ kind: "preview", text: raw.content[0].text });
      return;
    }

    // Results
    if (raw.type === "result") {
      onEvent({
        kind: "result",
        sessionId: raw.session_id,
        resultText: raw.result ?? raw.text ?? "",
        raw
      });
      return;
    }

    // Errors
    if (raw.type === "error") {
      onEvent({ kind: "error", message: raw.message ?? "Unknown stream error", raw });
    }
  }

  return {
    push(chunk: string): void {
      buffer += chunk;
      while (true) {
        const nextBreak = buffer.indexOf("\n");
        if (nextBreak === -1) break;
        const line = buffer.slice(0, nextBreak);
        buffer = buffer.slice(nextBreak + 1);
        handleLine(line);
      }
    },
    flush(): void {
      if (buffer.trim()) handleLine(buffer);
      buffer = "";
    }
  };
}
