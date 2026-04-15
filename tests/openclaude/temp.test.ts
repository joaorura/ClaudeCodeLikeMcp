import { describe, expect, it } from "vitest";
import { buildSyncArgs } from "../../src/openclaude/buildArgs.js";

describe("temp test", () => {
  it("works", () => {
    expect(buildSyncArgs({ prompt: "test" })).toBeDefined();
  });
});
