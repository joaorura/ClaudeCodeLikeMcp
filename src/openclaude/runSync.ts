import { spawnAndCollect, type SpawnResult } from "../process.js";
import { buildSyncArgs } from "./buildArgs.js";
import { resolveCommand } from "./resolveCommand.js";
import type { ServerConfig } from "../types.js";

export interface RunOpenClaudeSyncInput {
  config: ServerConfig;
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
    options?: { cwd?: string; timeoutMs?: number; env?: Record<string, string | undefined> }
  ) => Promise<SpawnResult> = spawnAndCollect
): Promise<RunOpenClaudeSyncResult> {
  const { command, engine } = resolveCommand(input.config);
  const result = await run(command, buildSyncArgs({ ...input, engine }), {
    cwd: input.workingDirectory,
    timeoutMs: 120_000,
    env: input.config.env
  });

  if (result.exitCode !== 0) {
    throw new Error((result.stderr || result.stdout || `${engine} sync run failed`).trim());
  }

  try {
    const jsonStart = result.stdout.indexOf("{");
    if (jsonStart === -1) throw new Error("no_json_found");
    
    const jsonContent = result.stdout.slice(jsonStart);
    const parsed = JSON.parse(jsonContent);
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
