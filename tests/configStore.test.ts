import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createConfigStore, defaultConfig } from "../src/configStore.js";

describe("createConfigStore", () => {
  it("returns defaults when the config file is missing", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-config-"));
    const store = createConfigStore(join(dir, "config.json"));

    await expect(store.load()).resolves.toEqual(defaultConfig);
  });

  it("persists user overrides", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-config-"));
    const file = join(dir, "config.json");
    const store = createConfigStore(file);

    await store.save({
      ...defaultConfig,
      defaultProvider: "anthropic",
      defaultModel: "claude-3-7-sonnet"
    });

    const saved = JSON.parse(await readFile(file, "utf8"));

    expect(saved.defaultProvider).toBe("anthropic");
    expect(saved.defaultModel).toBe("claude-3-7-sonnet");
  });
});
