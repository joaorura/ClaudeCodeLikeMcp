import type { ServerConfig, CliEngine } from "../types.js";

export function resolveCommand(
  config: ServerConfig,
  env: NodeJS.ProcessEnv = process.env
): { command: string; engine: CliEngine } {
  const engine = (env.CLI_ENGINE as CliEngine) || config.cliEngine || "openclaude";
  
  if (engine === "claude") {
    return {
      command: env.CLAUDE_COMMAND || config.claudeCommand || "claude",
      engine
    };
  }
  
  return {
    command: env.OPENCLAUDE_COMMAND || config.openclaudeCommand || "openclaude",
    engine
  };
}
