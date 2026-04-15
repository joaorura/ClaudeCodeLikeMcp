import { spawnAndCollect, type SpawnResult } from "../process.js";
import type { DoctorReport, ServerConfig } from "../types.js";
import { resolveOpenClaudeCommand } from "./resolveCommand.js";

const OPENCLAUDE_GITHUB_URL = "https://github.com/Gitlawb/openclaude";

export async function createDoctorReport(
  config: ServerConfig,
  run: (
    command: string,
    args: string[],
    options?: { cwd?: string; timeoutMs?: number }
  ) => Promise<SpawnResult> = spawnAndCollect
): Promise<DoctorReport> {
  const command = resolveOpenClaudeCommand(config);

  try {
    const result = await run(command, ["--version"], { timeoutMs: 15_000 });

    if (result.exitCode === 0) {
      return {
        status: "ok",
        command,
        detail: result.stdout.trim() || "OpenClaude responded successfully",
        helpUrl: OPENCLAUDE_GITHUB_URL
      };
    }

    return {
      status: "openclaude_not_healthy",
      command,
      detail: (result.stderr || result.stdout || "OpenClaude exited non-zero").trim(),
      helpUrl: OPENCLAUDE_GITHUB_URL
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {
        status: "openclaude_not_found",
        command,
        detail: "OpenClaude command was not found in PATH or OPENCLAUDE_COMMAND.",
        helpUrl: OPENCLAUDE_GITHUB_URL
      };
    }

    throw error;
  }
}
