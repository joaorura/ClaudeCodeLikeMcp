import { describe, expect, it, vi } from "vitest";
import { defaultConfig } from "../src/configStore.js";
import { createHandlers } from "../src/handlers.js";

describe("createHandlers", () => {
  it("returns an onboarding control manual with sync and async guidance", async () => {
    const handlers = createHandlers({
      configStore: {
        load: vi.fn().mockResolvedValue(defaultConfig),
        save: vi.fn()
      } as any,
      stateStore: {
        read: vi.fn().mockResolvedValue({ jobs: {}, sessions: {} }),
        upsertSession: vi.fn(),
        upsertJob: vi.fn(),
        patchJob: vi.fn()
      } as any,
      jobManager: {
        startAsyncJob: vi.fn(),
        getJobStatus: vi.fn(),
        getJobResult: vi.fn(),
        approveAction: vi.fn(),
        denyAction: vi.fn(),
        cancelJob: vi.fn(),
        listSessions: vi.fn().mockResolvedValue([]),
        cleanupOrphanedJobs: vi.fn()
      } as any,
      runOpenClaudeSync: vi.fn().mockResolvedValue({
        sessionId: "session-1",
        resultText: "done",
        raw: {}
      }),
      createDoctorReport: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        engine: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      })
    });

    const onboarding = await handlers.openclaude_onboard();

    expect(onboarding.instructions).toContain("run_sync for quick, low-risk, short requests");
    expect(onboarding.instructions).toContain("run_async for long or tool-using work");
    expect(onboarding.installPolicy).toContain("consult the OpenClaude GitHub repository");
  });

  it("stores provider changes and lists model presets", async () => {
    const save = vi.fn();
    const handlers = createHandlers({
      configStore: {
        load: vi.fn().mockResolvedValue(defaultConfig),
        save
      } as any,
      stateStore: {
        read: vi.fn().mockResolvedValue({ jobs: {}, sessions: {} }),
        upsertSession: vi.fn(),
        upsertJob: vi.fn(),
        patchJob: vi.fn()
      } as any,
      jobManager: {
        startAsyncJob: vi.fn(),
        getJobStatus: vi.fn(),
        getJobResult: vi.fn(),
        approveAction: vi.fn(),
        denyAction: vi.fn(),
        cancelJob: vi.fn(),
        listSessions: vi.fn().mockResolvedValue([]),
        cleanupOrphanedJobs: vi.fn()
      } as any,
      runOpenClaudeSync: vi.fn(),
      createDoctorReport: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        engine: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      })
    });

    const models = await handlers.openclaude_list_models();
    expect(models.presets.default.provider).toBe("anthropic");

    await handlers.openclaude_set_provider({ defaultProvider: "openai" });
    expect(save).toHaveBeenCalled();
  });

  it("resumes a prior session in async mode with config defaults", async () => {
    const startAsyncJob = vi.fn().mockResolvedValue({
      jobId: "job-1",
      sessionId: "session-1"
    });
    const handlers = createHandlers({
      configStore: {
        load: vi.fn().mockResolvedValue({
          ...defaultConfig,
          defaultProvider: "anthropic",
          defaultModel: "claude-3-7-sonnet"
        }),
        save: vi.fn()
      } as any,
      stateStore: {
        read: vi.fn().mockResolvedValue({ jobs: {}, sessions: {} }),
        upsertSession: vi.fn(),
        upsertJob: vi.fn(),
        patchJob: vi.fn()
      } as any,
      jobManager: {
        startAsyncJob,
        getJobStatus: vi.fn(),
        getJobResult: vi.fn(),
        approveAction: vi.fn(),
        denyAction: vi.fn(),
        cancelJob: vi.fn(),
        listSessions: vi.fn().mockResolvedValue([]),
        cleanupOrphanedJobs: vi.fn()
      } as any,
      runOpenClaudeSync: vi.fn(),
      createDoctorReport: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        engine: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      })
    });

    await handlers.openclaude_resume_session({
      sessionId: "session-1",
      prompt: "continue the analysis",
      mode: "async"
    });

    expect(startAsyncJob).toHaveBeenCalledWith({
      sessionId: "session-1",
      resume: "session-1",
      prompt: "continue the analysis",
      workingDirectory: undefined,
      provider: "anthropic",
      model: "claude-3-7-sonnet"
    });
  });
});
