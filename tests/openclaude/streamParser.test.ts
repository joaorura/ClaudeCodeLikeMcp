import { describe, expect, it } from "vitest";
import { createOpenClaudeStreamParser } from "../../src/openclaude/streamParser.js";
import type { OpenClaudeStreamEvent } from "../../src/types.js";

describe("createOpenClaudeStreamParser", () => {
  it("parses session updates and permissions", () => {
    const events: OpenClaudeStreamEvent[] = [];
    const parser = createOpenClaudeStreamParser("openclaude", (event) => events.push(event));

    parser.push(
      [
        JSON.stringify({
          type: "system",
          subtype: "session_state_changed",
          session_id: "session-1"
        }),
        JSON.stringify({
          type: "control_request",
          subtype: "can_use_tool",
          request_id: "req-1",
          tool_name: "Bash",
          tool_use_id: "tool-1",
          tool_input: { command: "git status" }
        })
      ].join("\n") + "\n"
    );

    expect(events).toEqual([
      { kind: "session", sessionId: "session-1" },
      {
        kind: "permission",
        requestId: "req-1",
        toolUseId: "tool-1",
        toolName: "Bash",
        summary: "git status",
        raw: {
          type: "control_request",
          subtype: "can_use_tool",
          request_id: "req-1",
          tool_name: "Bash",
          tool_use_id: "tool-1",
          tool_input: { command: "git status" }
        }
      }
    ]);
  });

  it("buffers partial lines and emits final results", () => {
    const events: OpenClaudeStreamEvent[] = [];
    const parser = createOpenClaudeStreamParser("openclaude", (event) => events.push(event));

    parser.push("{\"type\":\"result\",\"session_id\":\"session-2\",\"result\":\"done\"}");
    parser.push("\n");

    expect(events).toEqual([
      {
        kind: "result",
        sessionId: "session-2",
        resultText: "done",
        raw: { type: "result", session_id: "session-2", result: "done" }
      }
    ]);
  });
});
