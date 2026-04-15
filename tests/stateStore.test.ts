// tests/stateStore.test.ts
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createStateStore } from "../src/stateStore.js";

describe("createStateStore", () => {
  it("returns an empty metadata document when the file is missing", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-state-"));
    const store = createStateStore(join(dir, "state.json"));

    await expect(store.read()).resolves.toEqual({ jobs: {}, sessions: {} });
  });

  it("upserts jobs and sessions and patches job status", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-state-"));
    const store = createStateStore(join(dir, "state.json"));

    await store.upsertSession({
      id: "session-1",
      lastJobId: "job-1",
      updatedAt: "2026-04-14T18:00:00.000Z"
    });

    await store.upsertJob({
      id: "job-1",
      sessionId: "session-1",
      mode: "async",
      status: "running",
      prompt: "scan repository",
      createdAt: "2026-04-14T18:00:00.000Z",
      updatedAt: "2026-04-14T18:00:00.000Z"
    });

    await store.patchJob("job-1", {
      status: "completed",
      resultText: "done",
      updatedAt: "2026-04-14T18:01:00.000Z"
    });

    const state = await store.read();

    expect(state.sessions["session-1"].lastJobId).toBe("job-1");
    expect(state.jobs["job-1"].status).toBe("completed");
    expect(state.jobs["job-1"].resultText).toBe("done");
  });
});
