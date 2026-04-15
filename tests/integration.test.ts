import { describe, expect, it, vi } from "vitest";
import { join } from "node:path";
import { createJobManager } from "../src/jobManager.js";
import { createStateStore } from "../src/stateStore.js";
import { defaultConfig } from "../src/configStore.js";

describe("Integration Robustness (OpenClaude vs Claude)", () => {
  it("runs async job with openclaude engine", async () => {
    const dir = ".worktrees/feature-claude-engine/tests";
    const stateStore = createStateStore(join(dir, "state-oc.json"));
    
    const manager = createJobManager({
      config: { ...defaultConfig, cliEngine: "openclaude" },
      stateStore,
      doctor: vi.fn().mockResolvedValue({ status: "ok", command: "node", detail: "mock" })
    });

    // Mock spawn to point to our mock-cli
    const { jobId } = await manager.startAsyncJob({
      prompt: "test",
      workingDirectory: process.cwd()
    });

    const job = await manager.getJobStatus(jobId);
    expect(job.status).toBe("running");
  });
});
