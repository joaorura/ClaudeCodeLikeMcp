import type { ServerConfig } from "../types.js";

export function resolveOpenClaudeCommand(
  config: ServerConfig,
  env: NodeJS.ProcessEnv = process.env
): string {
  return env.OPENCLAUDE_COMMAND || config.openclaudeCommand || "openclaude";
}
