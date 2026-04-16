import { randomUUID } from "node:crypto";
import type { createConfigStore } from "./configStore.js";
import type { createStateStore } from "./stateStore.js";
import type { createJobManager } from "./jobManager.js";
import type { RunOpenClaudeSyncInput, RunOpenClaudeSyncResult } from "./openclaude/runSync.js";

interface HandlerDependencies {
  configStore: ReturnType<typeof createConfigStore>;
  stateStore: ReturnType<typeof createStateStore>;
  jobManager: ReturnType<typeof createJobManager>;
  runOpenClaudeSync: (
    input: RunOpenClaudeSyncInput
  ) => Promise<RunOpenClaudeSyncResult>;
  createDoctorReport: () => Promise<{
    status: "ok" | "openclaude_not_found" | "openclaude_not_healthy";
    command: string;
    engine: import("./types.js").CliEngine;
    detail: string;
    helpUrl: string;
  }>;
}

export function createHandlers({
  configStore,
  stateStore,
  jobManager,
  runOpenClaudeSync,
  createDoctorReport
}: HandlerDependencies) {
  return {
    async openclaude_onboard() {
      const config = await configStore.load();
      const doctor = await createDoctorReport();

      return {
        health: doctor,
        command: config.openclaudeCommand,
        installPolicy:
          "This MCP does not install OpenClaude. If OpenClaude is missing or unhealthy, consult the OpenClaude GitHub repository.",
        identities:
          "session_id is conversational continuity. job_id is operational tracking for async work.",
        instructions: [
          "1. run_sync for quick, low-risk, short requests",
          "2. run_async for long or tool-using work",
          "3. check job status while async work is running",
          "4. inspect pending action details if confirmation is required",
          "5. approve or deny explicitly",
          "6. fetch the final result when complete",
          "7. use session resume when continuing a prior thread"
        ].join("\n"),
        permissionFlow:
          "OpenClaude emits control_request messages during async work. The MCP records them as pending actions and waits for openclaude_approve_action or openclaude_deny_action."
      };
    },

    async openclaude_run_sync(input: {
      prompt: string;
      workingDirectory?: string;
      sessionId?: string;
      resume?: string;
      provider?: string;
      model?: string;
    }) {
      const config = await configStore.load();
      const doctor = await createDoctorReport();

      if (doctor.status !== "ok") {
        return doctor;
      }

      const sessionId = input.sessionId ?? input.resume ?? randomUUID();
      const result = await runOpenClaudeSync({
        config,
        prompt: input.prompt,
        workingDirectory: input.workingDirectory,
        sessionId,
        resume: input.resume,
        provider: input.provider ?? config.defaultProvider,
        model: input.model ?? config.defaultModel
      });

      await stateStore.upsertSession({
        id: result.sessionId ?? sessionId,
        lastJobId: undefined,
        updatedAt: new Date().toISOString()
      });

      return {
        mode: "sync",
        sessionId: result.sessionId ?? sessionId,
        result: result.resultText
      };
    },

    async openclaude_run_async(input: {
      prompt: string;
      workingDirectory?: string;
      sessionId?: string;
      resume?: string;
      provider?: string;
      model?: string;
    }) {
      const config = await configStore.load();
      return await jobManager.startAsyncJob({
        ...input,
        provider: input.provider ?? config.defaultProvider,
        model: input.model ?? config.defaultModel
      });
    },

    async openclaude_resume_session(input: {
      sessionId: string;
      prompt: string;
      mode: "sync" | "async";
      workingDirectory?: string;
      provider?: string;
      model?: string;
    }) {
      if (input.mode === "sync") {
        const config = await configStore.load();
        const doctor = await createDoctorReport();

        if (doctor.status !== "ok") {
          return doctor;
        }

        const result = await runOpenClaudeSync({
          config,
          prompt: input.prompt,
          workingDirectory: input.workingDirectory,
          sessionId: input.sessionId,
          resume: input.sessionId,
          provider: input.provider ?? config.defaultProvider,
          model: input.model ?? config.defaultModel
        });

        await stateStore.upsertSession({
          id: result.sessionId ?? input.sessionId,
          lastJobId: undefined,
          updatedAt: new Date().toISOString()
        });

        return {
          mode: "sync",
          sessionId: result.sessionId ?? input.sessionId,
          result: result.resultText
        };
      }

      return await jobManager.startAsyncJob({
        prompt: input.prompt,
        workingDirectory: input.workingDirectory,
        resume: input.sessionId,
        sessionId: input.sessionId,
        provider: input.provider,
        model: input.model
      });
    },

    async openclaude_job_status(input: { jobId: string }) {
      if (!/^[0-9a-f-]{36}$/i.test(input.jobId)) {
        throw new Error("invalid_job_id_format");
      }
      return await jobManager.getJobStatus(input.jobId);
    },

    async openclaude_job_result(input: { jobId: string }) {
      if (!/^[0-9a-f-]{36}$/i.test(input.jobId)) {
        throw new Error("invalid_job_id_format");
      }
      return await jobManager.getJobResult(input.jobId);
    },

    async openclaude_job_cancel(input: { jobId: string }) {
      if (!/^[0-9a-f-]{36}$/i.test(input.jobId)) {
        throw new Error("invalid_job_id_format");
      }
      await jobManager.cancelJob(input.jobId);
      return { status: "cancelled", jobId: input.jobId };
    },

    async openclaude_pending_action(input: { jobId: string }) {
      if (!/^[0-9a-f-]{36}$/i.test(input.jobId)) {
        throw new Error("invalid_job_id_format");
      }
      const job = await jobManager.getJobStatus(input.jobId);
      return job.pendingAction ?? null;
    },

    async openclaude_approve_action(input: { jobId: string }) {
      if (!/^[0-9a-f-]{36}$/i.test(input.jobId)) {
        throw new Error("invalid_job_id_format");
      }
      await jobManager.approveAction(input.jobId);
      return { status: "running", jobId: input.jobId };
    },

    async openclaude_deny_action(input: { jobId: string; message?: string }) {
      if (!/^[0-9a-f-]{36}$/i.test(input.jobId)) {
        throw new Error("invalid_job_id_format");
      }
      await jobManager.denyAction(input.jobId, input.message);
      return { status: "running", jobId: input.jobId };
    },

    async openclaude_list_models() {
      const config = await configStore.load();
      return { presets: config.modelPresets };
    },

    async openclaude_provider_info() {
      const config = await configStore.load();
      return {
        defaultProvider: config.defaultProvider,
        defaultModel: config.defaultModel,
        command: config.openclaudeCommand
      };
    },

    async openclaude_set_provider(input: {
      defaultProvider: string;
      defaultModel?: string;
    }) {
      const config = await configStore.load();
      const nextConfig = {
        ...config,
        defaultProvider: input.defaultProvider,
        defaultModel: input.defaultModel ?? config.defaultModel
      };
      await configStore.save(nextConfig);
      return nextConfig;
    },

    async openclaude_doctor() {
      return await createDoctorReport();
    },

    async openclaude_debug_env() {
      return {
        OPENAI_API_KEY: process.env.OPENAI_API_KEY ? "PRESENT (length " + process.env.OPENAI_API_KEY.length + ")" : "MISSING",
        CLAUDE_CODE_USE_OPENAI: process.env.CLAUDE_CODE_USE_OPENAI,
        OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
        PATH: process.env.Path || process.env.PATH,
        USERPROFILE: process.env.USERPROFILE
      };
    },

    async openclaude_session_list() {
      return await jobManager.listSessions();
    }
  };
}
