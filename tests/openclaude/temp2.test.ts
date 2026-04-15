import { describe, expect, it } from "vitest";
import { runOpenClaudeSync } from "../../src/openclaude/runSync.js";

describe("temp test 2", () => {
  it("imports", () => {
    expect(runOpenClaudeSync).toBeDefined();
  });
});
