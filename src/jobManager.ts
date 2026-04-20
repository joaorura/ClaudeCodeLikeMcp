import { randomUUID } from "node:crypto";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import type { ServerConfig, JobRecord, CliEngine, DoctorReport } from "./types.js";
import { createInterruptLine, createPermissionResponseLine, createUserPromptLine, buildAsyncArgs } from "./openclaude/buildArgs.js";
import { createOpenClaudeStreamParser } from "./openclaude/streamParser.js";
import { resolveCommand } from "./openclaude/resolveCommand.js";
import type { createStateStore } from "./stateStore.js";

interface JobManagerDependencies {
  config: ServerConfig;
  stateStore: ReturnType<typeof createStateStore>;
  doctor: () => Promise<DoctorReport>;
  spawnProcess?: (
    command: string,
    args: string[],
    options: { cwd?: string }
  ) => ChildProcessWithoutNullStreams;
  now?: () => string;
}

export function createJobManager({
  config,
  stateStore,
  doctor,
  spawnProcess = (command, args, options) =>
    spawn(command, args, {
      cwd: options.cwd,
      stdio: ["pipe", "pipe", "pipe"]
    }),
  now = () => new Date().toISOString()
}: JobManagerDependencies) {
  const children = new Map<string, ChildProcessWithoutNullStreams>();

  return {
    async startAsyncJob(input: {
      prompt: string;
      workingDirectory?: string;
      sessionId?: string;
      resume?: string;
      provider?: string;
      model?: string;
    }) {
      const report = await doctor();
      if (report.status !== "ok") {
        throw new Error(report.detail);
      }

      const jobId = randomUUID();
      const sessionId = input.sessionId ?? randomUUID();
      const child = spawnProcess(
        report.command,
        buildAsyncArgs({
          engine: report.engine,
          sessionId,
          resume: input.resume,
          provider: input.provider,
          model: input.model
        }),
        { cwd: input.workingDirectory }
      );

      const record: JobRecord = {
        id: jobId,
        sessionId,
        mode: "async",
        status: "running",
        prompt: input.prompt,
        workingDirectory: input.workingDirectory,
        createdAt: now(),
        updatedAt: now(),
        pid: child.pid
      };

      children.set(jobId, child);
      await stateStore.upsertJob(record);
      await stateStore.upsertSession({
        id: sessionId,
        lastJobId: jobId,
        updatedAt: now()
      });

      const parser = createOpenClaudeStreamParser(report.engine, async (event) => {
        if (event.kind === "preview") {
          await stateStore.patchJob(jobId, {
            lastActivity: { type: "thinking", detail: event.text },
            updatedAt: now()
          });
          return;
        }

        if (event.kind === "permission") {
          await stateStore.patchJob(jobId, {
            status: "waiting_for_confirmation",
            pendingAction: {
              requestId: event.requestId,
              toolName: event.toolName,
              summary: event.summary,
              raw: event.raw
            },
            lastActivity: { type: "using_tool", detail: `Waiting for permission to use: ${event.toolName}` },
            updatedAt: now()
          });
          return;
        }

        if (event.kind === "result") {
          await stateStore.patchJob(jobId, {
            status: "completed",
            resultText: event.resultText,
            pendingAction: undefined,
            lastActivity: { type: "completed" },
            updatedAt: now()
          });
          return;
        }

        if (event.kind === "error") {
          await stateStore.patchJob(jobId, {
            errorMessage: event.message,
            lastActivity: { type: "error", detail: event.message },
            updatedAt: now()
          });
          return;
        }
      });

      child.stdout.on("data", (chunk) => parser.push(chunk.toString("utf8")));
      child.on("close", async () => {
        children.delete(jobId);
        const current = (await stateStore.read()).jobs[jobId];
        if (current && current.status !== "completed" && current.status !== "cancelled") {
          await stateStore.patchJob(jobId, {
            status: "failed",
            errorMessage: "openclaude_process_exited",
            updatedAt: now()
          });
        }
      });

      child.stdin.write(createUserPromptLine(input.prompt, sessionId));

      return { jobId, sessionId };
    },

    async getJobStatus(jobId: string) {
      const state = await stateStore.read();
      const job = state.jobs[jobId];
      if (!job) {
        throw new Error("job_not_found");
      }
      return job;
    },

    async getJobResult(jobId: string) {
      const job = await this.getJobStatus(jobId);
      if (job.status === "waiting_for_confirmation") {
        throw new Error("job_waiting_for_confirmation");
      }
      if (job.status !== "completed") {
        throw new Error("job_not_complete");
      }
      return job;
    },

    async approveAction(jobId: string) {
      const job = await this.getJobStatus(jobId);
      if (!job.pendingAction) {
        throw new Error("job_not_waiting_for_confirmation");
      }

      const child = children.get(jobId);
      if (!child) {
        throw new Error("openclaude_process_exited");
      }

      const { engine } = resolveCommand(config);

      child.stdin.write(
        createPermissionResponseLine(
          engine,
          job.pendingAction.requestId,
          String((job.pendingAction.raw as { tool_use_id?: string }).tool_use_id ?? ""),
          "allow"
        )
      );

      await stateStore.patchJob(jobId, {
        status: "running",
        pendingAction: undefined,
        updatedAt: now()
      });
    },

    async denyAction(jobId: string, message?: string) {
      const job = await this.getJobStatus(jobId);
      if (!job.pendingAction) {
        throw new Error("job_not_waiting_for_confirmation");
      }

      const child = children.get(jobId);
      if (!child) {
        throw new Error("openclaude_process_exited");
      }

      const { engine } = resolveCommand(config);

      child.stdin.write(
        createPermissionResponseLine(
          engine,
          job.pendingAction.requestId,
          String((job.pendingAction.raw as { tool_use_id?: string }).tool_use_id ?? ""),
          "deny",
          message
        )
      );

      await stateStore.patchJob(jobId, {
        status: "running",
        pendingAction: undefined,
        updatedAt: now()
      });
    },

    async cancelJob(jobId: string) {
      const child = children.get(jobId);
      if (child) {
        child.stdin.write(createInterruptLine());
      }

      await stateStore.patchJob(jobId, {
        status: "cancelled",
        updatedAt: now()
      });

      if (child) {
        child.kill("SIGTERM");
      }
    },

    async listSessions() {
      const state = await stateStore.read();
      return Object.values(state.sessions).sort((left, right) =>
        right.updatedAt.localeCompare(left.updatedAt)
      );
    },

    async cleanupOrphanedJobs() {
      const state = await stateStore.read();
      const runningJobs = Object.values(state.jobs).filter(
        (job) => job.status === "running" || job.status === "waiting_for_confirmation"
      );

      for (const job of runningJobs) {
        if (!children.has(job.id)) {
          let isAlive = false;
          if (job.pid) {
            try {
              process.kill(job.pid, 0);
              isAlive = true;
            } catch {
              isAlive = false;
            }
          }

          if (!isAlive) {
            await stateStore.patchJob(job.id, {
              status: "failed",
              errorMessage: "openclaude_process_lost_on_restart",
              updatedAt: now()
            });
          }
        }
      }
    }
  };
}
