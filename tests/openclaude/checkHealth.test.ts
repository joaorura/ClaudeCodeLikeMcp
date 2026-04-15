import { describe, expect, it, vi } from "vitest";
import { defaultConfig } from "../../src/configStore.js";
import { createDoctorReport } from "../../src/openclaude/checkHealth.js";
import { resolveOpenClaudeCommand } from "../../src/openclaude/resolveCommand.js";

describe("resolveOpenClaudeCommand", () => {
  it("prefers OPENCLAUDE_COMMAND over saved config", () => {
    expect(
      resolveOpenClaudeCommand(defaultConfig, {
        OPENCLAUDE_COMMAND: "C:/tools/openclaude.cmd"
      })
    ).toBe("C:/tools/openclaude.cmd");
  });
});

describe("createDoctorReport", () => {
  it("reports a healthy OpenClaude executable", async () => {
    const run = vi.fn().mockResolvedValue({
      stdout: "openclaude 1.0.0",
      stderr: "",
      exitCode: 0,
      signal: null
    });

    const report = await createDoctorReport(defaultConfig, run);

    expect(report.status).toBe("ok");
    expect(report.detail).toContain("openclaude 1.0.0");
  });

  it("returns GitHub guidance when OpenClaude is missing", async () => {
    const missing = Object.assign(new Error("spawn ENOENT"), { code: "ENOENT" });
    const run = vi.fn().mockRejectedValue(missing);

    const report = await createDoctorReport(defaultConfig, run);

    expect(report.status).toBe("openclaude_not_found");
    expect(report.helpUrl).toBe("https://github.com/Gitlawb/openclaude");
  });

  it("marks the install unhealthy when version exits non-zero", async () => {
    const run = vi.fn().mockResolvedValue({
      stdout: "",
      stderr: "panic",
      exitCode: 1,
      signal: null
    });

    const report = await createDoctorReport(defaultConfig, run);

    expect(report.status).toBe("openclaude_not_healthy");
    expect(report.detail).toContain("panic");
  });
});
