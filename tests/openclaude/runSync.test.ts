import { describe, expect, it, vi } from "vitest";
import { buildSyncArgs } from "../../src/openclaude/buildArgs.js";
import { runOpenClaudeSync } from "../../src/openclaude/runSync.js";
import { defaultConfig } from "../../src/configStore.js";

describe("buildSyncArgs", () => {
  it("builds print mode args with resume and model overrides", () => {
    expect(
      buildSyncArgs({
        prompt: "summarize the repository",
        engine: "openclaude",
        resume: "session-1",
        provider: "anthropic",
        model: "claude-3-7-sonnet"
      })
    ).toEqual([
      "-p",
      "summarize the repository",
      "--output-format",
      "json",
      "--resume",
      "session-1",
      "--provider",
      "anthropic",
      "--model",
      "claude-3-7-sonnet"
    ]);
  });
});

describe("runOpenClaudeSync", () => {
  it("parses structured json output", async () => {
    const run = vi.fn().mockResolvedValue({
      stdout: JSON.stringify({
        session_id: "session-1",
        result: "analysis complete"
      }),
      stderr: "",
      exitCode: 0,
      signal: null
    });

    const result = await runOpenClaudeSync(
      {
        config: defaultConfig,
        prompt: "summarize the repository",
      },
      run
    );

    expect(result.sessionId).toBe("session-1");
    expect(result.resultText).toBe("analysis complete");
  });

  it("falls back to raw text when stdout is not json", async () => {
    const run = vi.fn().mockResolvedValue({
      stdout: "plain text result",
      stderr: "",
      exitCode: 0,
      signal: null
    });

    const result = await runOpenClaudeSync(
      {
        config: defaultConfig,
        prompt: "echo a plain result"
      },
      run
    );

    expect(result.resultText).toBe("plain text result");
  });
});
