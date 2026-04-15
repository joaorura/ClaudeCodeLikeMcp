import { spawnAndCollect, type SpawnResult } from "../process.js";
import type { DoctorReport, ServerConfig } from "../types.js";
import { resolveCommand } from "./resolveCommand.js";

const GITHUB_URL = "https://github.com/Gitlawb/openclaude";

export async function createDoctorReport(
  config: ServerConfig,
  run: (
    command: string,
    args: string[],
    options?: { cwd?: string; timeoutMs?: number }
  ) => Promise<SpawnResult> = spawnAndCollect
): Promise<DoctorReport> {
  const { command, engine } = resolveCommand(config);

  try {
    const result = await run(command, ["--version"], { timeoutMs: 15_000 });

    if (result.exitCode === 0) {
      return {
        status: "ok",
        command,
        engine,
        detail: result.stdout.trim() || `${engine} responded successfully`,
        helpUrl: GITHUB_URL
      };
    }

    return {
      status: "openclaude_not_healthy",
      command,
      engine,
      detail: (result.stderr || result.stdout || `${engine} exited non-zero`).trim(),
      helpUrl: GITHUB_URL
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {
        status: "openclaude_not_found",
        command,
        engine,
        detail: `${engine} command was not found in PATH or configured command.`,
        helpUrl: GITHUB_URL
      };
    }

    throw error;
  }
}
