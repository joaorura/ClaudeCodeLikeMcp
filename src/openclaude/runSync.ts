import { spawnAndCollect, type SpawnResult } from "../process.js";
import { buildSyncArgs } from "./buildArgs.js";

export interface RunOpenClaudeSyncInput {
  command: string;
  prompt: string;
  sessionId?: string;
  resume?: string;
  provider?: string;
  model?: string;
  workingDirectory?: string;
}

export interface RunOpenClaudeSyncResult {
  sessionId?: string;
  resultText: string;
  raw: unknown;
}

export async function runOpenClaudeSync(
  input: RunOpenClaudeSyncInput,
  run: (
    command: string,
    args: string[],
    options?: { cwd?: string; timeoutMs?: number }
  ) => Promise<SpawnResult> = spawnAndCollect
): Promise<RunOpenClaudeSyncResult> {
  const result = await run(input.command, buildSyncArgs(input), {
    cwd: input.workingDirectory,
    timeoutMs: 120_000
  });

  if (result.exitCode !== 0) {
    throw new Error((result.stderr || result.stdout || "OpenClaude sync run failed").trim());
  }

  try {
    const parsed = JSON.parse(result.stdout);
    return {
      sessionId: parsed.session_id ?? parsed.sessionId,
      resultText: parsed.result ?? parsed.text ?? "",
      raw: parsed
    };
  } catch {
    return {
      sessionId: input.sessionId ?? input.resume,
      resultText: result.stdout.trim(),
      raw: result.stdout
    };
  }
}
