import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import envPaths from "env-paths";

const paths = envPaths("openclaude-gemini-mcp", { suffix: "" });

export function getConfigFilePath(): string {
  return `${paths.config}/config.json`;
}

export function getStateFilePath(): string {
  return `${paths.data}/state.json`;
}

export async function ensureAppDirectories(targetFile: string): Promise<void> {
  await mkdir(dirname(targetFile), { recursive: true });
}
