import { PassThrough } from "node:stream";
import { EventEmitter } from "node:events";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { defaultConfig } from "../src/configStore.js";
import { createJobManager } from "../src/jobManager.js";
import { createStateStore } from "../src/stateStore.js";

async function waitForStatus(manager: any, jobId: string, status: string) {
  for (let i = 0; i < 50; i++) {
    const job = await manager.getJobStatus(jobId);
    if (job.status === status) return job;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const last = await manager.getJobStatus(jobId);
  throw new Error(`Timed out waiting for status ${status}. Last status: ${last.status}`);
}

class FakeChild extends EventEmitter {
  stdin = new PassThrough();
  stdout = new PassThrough();
  stderr = new PassThrough();
  killed = false;
  pid = 12345;

  kill(): boolean {
    this.killed = true;
    this.emit("close", 0, null);
    return true;
  }
}

describe("createJobManager", () => {
  it("tracks permission requests and approval responses", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-jobs-"));
    const stateStore = createStateStore(join(dir, "state.json"));
    const child = new FakeChild();
    const spawnProcess = vi.fn().mockReturnValue(child);

    const manager = createJobManager({
      config: defaultConfig,
      stateStore,
      doctor: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        engine: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      }),
      spawnProcess,
      now: () => "2026-04-14T18:00:00.000Z"
    });

    const started = await manager.startAsyncJob({
      prompt: "inspect the repository",
      workingDirectory: process.cwd()
    });

    child.stdout.write(
      `${JSON.stringify({
        type: "control_request",
        subtype: "can_use_tool",
        request_id: "req-1",
        tool_name: "Bash",
        tool_use_id: "tool-1",
        tool_input: { command: "git status" }
      })}\n`
    );

    const waiting = await waitForStatus(manager, started.jobId, "waiting_for_confirmation");
    expect(waiting.pendingAction?.summary).toBe("git status");

    await manager.approveAction(started.jobId);

    const stdinOutput = child.stdin.read()?.toString("utf8") ?? "";
    expect(stdinOutput).toContain("\"behavior\":\"allow\"");
  });

  it("marks jobs complete when a result event arrives", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-jobs-"));
    const stateStore = createStateStore(join(dir, "state.json"));
    const child = new FakeChild();
    const spawnProcess = vi.fn().mockReturnValue(child);

    const manager = createJobManager({
      config: defaultConfig,
      stateStore,
      doctor: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        engine: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      }),
      spawnProcess,
      now: () => "2026-04-14T18:00:00.000Z"
    });

    const started = await manager.startAsyncJob({
      prompt: "inspect the repository",
      workingDirectory: process.cwd()
    });

    child.stdout.write(
      `${JSON.stringify({
        type: "result",
        session_id: started.sessionId,
        result: "analysis complete"
      })}\n`
    );

    await waitForStatus(manager, started.jobId, "completed");
    const result = await manager.getJobResult(started.jobId);
    expect(result.status).toBe("completed");
    expect(result.resultText).toBe("analysis complete");
  });

  it("writes an interrupt and marks the job cancelled", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-jobs-"));
    const stateStore = createStateStore(join(dir, "state.json"));
    const child = new FakeChild();
    const spawnProcess = vi.fn().mockReturnValue(child);

    const manager = createJobManager({
      config: defaultConfig,
      stateStore,
      doctor: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        engine: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      }),
      spawnProcess,
      now: () => "2026-04-14T18:00:00.000Z"
    });

    const started = await manager.startAsyncJob({
      prompt: "inspect the repository",
      workingDirectory: process.cwd()
    });

    await manager.cancelJob(started.jobId);

    const state = await waitForStatus(manager, started.jobId, "cancelled");
    const stdinOutput = child.stdin.read()?.toString("utf8") ?? "";

    expect(stdinOutput).toContain("\"subtype\":\"interrupt\"");
    expect(state.status).toBe("cancelled");
  });

  it("updates lastActivity on preview and permission events", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-jobs-"));
    const stateStore = createStateStore(join(dir, "state.json"));
    const child = new FakeChild();
    const spawnProcess = vi.fn().mockReturnValue(child);

    const manager = createJobManager({
      config: defaultConfig,
      stateStore,
      doctor: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        engine: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      }),
      spawnProcess,
      now: () => "2026-04-14T18:00:00.000Z"
    });

    const started = await manager.startAsyncJob({
      prompt: "inspect the repository",
      workingDirectory: process.cwd()
    });

    child.stdout.write(
      `${JSON.stringify({
        type: "assistant",
        text: "Thinking about the files..."
      })}\n`
    );

    // Wait for activity to be patched
    let job = await manager.getJobStatus(started.jobId);
    for (let i = 0; i < 50 && (!job.lastActivity || job.lastActivity.type !== "thinking"); i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      job = await manager.getJobStatus(started.jobId);
    }
    expect(job.lastActivity).toEqual({ type: "thinking", detail: "Thinking about the files..." });

    child.stdout.write(
      `${JSON.stringify({
        type: "control_request",
        subtype: "can_use_tool",
        request_id: "req-1",
        tool_name: "Bash",
        tool_use_id: "tool-1",
        tool_input: { command: "ls" }
      })}\n`
    );

    await waitForStatus(manager, started.jobId, "waiting_for_confirmation");
    job = await manager.getJobStatus(started.jobId);
    expect(job.lastActivity).toEqual({
      type: "using_tool",
      detail: "Waiting for permission to use: Bash"
    });

    child.stdout.write(
      `${JSON.stringify({
        type: "result",
        session_id: started.sessionId,
        result: "done"
      })}\n`
    );

    await waitForStatus(manager, started.jobId, "completed");
    job = await manager.getJobStatus(started.jobId);
    expect(job.lastActivity).toEqual({ type: "completed" });
  });

  it("marks the job failed when the child exits before a result", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-jobs-"));
    const stateStore = createStateStore(join(dir, "state.json"));
    const child = new FakeChild();
    const spawnProcess = vi.fn().mockReturnValue(child);

    const manager = createJobManager({
      config: defaultConfig,
      stateStore,
      doctor: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        engine: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      }),
      spawnProcess,
      now: () => "2026-04-14T18:00:00.000Z"
    });

    const started = await manager.startAsyncJob({
      prompt: "inspect the repository",
      workingDirectory: process.cwd()
    });

    child.emit("close", 1, null);

    const state = await waitForStatus(manager, started.jobId, "failed");
    expect(state.status).toBe("failed");
    expect(state.errorMessage).toBe("openclaude_process_exited");
  });
});
