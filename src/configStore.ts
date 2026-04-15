import { readFile, writeFile } from "node:fs/promises";
import { ensureAppDirectories, getConfigFilePath } from "./paths.js";
import type { ServerConfig } from "./types.js";

export const defaultConfig: ServerConfig = {
  openclaudeCommand: "openclaude",
  claudeCommand: "claude",
  cliEngine: "openclaude",
  modelPresets: {
    default: {
      provider: "anthropic",
      model: "claude-3-7-sonnet",
      description: "Balanced default for general OpenClaude work"
    },
    fast: {
      provider: "anthropic",
      model: "claude-3-5-haiku",
      description: "Fast path for short classification or summary tasks"
    }
  }
};

export function createConfigStore(filePath = getConfigFilePath()) {
  return {
    async load(): Promise<ServerConfig> {
      try {
        const raw = await readFile(filePath, "utf8");
        return { ...defaultConfig, ...JSON.parse(raw) };
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
          return defaultConfig;
        }

        throw error;
      }
    },
    async save(config: ServerConfig): Promise<void> {
      await ensureAppDirectories(filePath);
      await writeFile(filePath, JSON.stringify(config, null, 2), "utf8");
    }
  };
}
