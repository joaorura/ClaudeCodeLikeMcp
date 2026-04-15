import { describe, expect, it, vi } from "vitest";
import { TOOL_DEFINITIONS } from "../src/toolDefinitions.js";
import { createToolCallDispatcher } from "../src/mcpServer.js";

describe("createToolCallDispatcher", () => {
  it("lists the full tool catalog", () => {
    expect(TOOL_DEFINITIONS.length).toBeGreaterThan(10);
    expect(TOOL_DEFINITIONS.find(t => t.name === "openclaude_run_sync")).toBeDefined();
  });

  it("dispatches to the correct handler", async () => {
    const onboard = vi.fn().mockResolvedValue({ status: "ok" });
    const handlers = { openclaude_onboard: onboard } as any;
    const dispatch = createToolCallDispatcher(handlers);

    const result = await dispatch({
      method: "tools/call",
      params: { name: "openclaude_onboard", arguments: {} }
    });

    expect(onboard).toHaveBeenCalled();
    expect(JSON.parse(result.content[0].text).status).toBe("ok");
  });

  it("throws for unknown tools", async () => {
    const dispatch = createToolCallDispatcher({} as any);

    await expect(
      dispatch({
        method: "tools/call",
        params: { name: "unknown_tool", arguments: {} }
      })
    ).rejects.toThrow("Unknown tool: unknown_tool");
  });
});

