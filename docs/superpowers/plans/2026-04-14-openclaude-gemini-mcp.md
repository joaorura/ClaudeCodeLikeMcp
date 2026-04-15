# OpenClaude Gemini MCP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Gemini CLI oriented MCP server that wraps OpenClaude safely, chooses sync or async execution correctly, surfaces permission requests back to the caller, and explains the control model clearly through onboarding.

**Architecture:** The server is a Node.js stdio MCP that keeps a thin local metadata store while delegating conversational durability to OpenClaude session persistence. Short requests spawn fresh `openclaude -p` processes, while long-running work keeps a dedicated `stream-json` child alive per active job and bridges `control_request` / `control_response` through explicit MCP tools.

**Tech Stack:** Node.js 20, TypeScript, `@modelcontextprotocol/sdk`, `env-paths`, Vitest

---

## File Structure

- Create: `package.json` - project metadata, scripts, runtime dependencies
- Create: `tsconfig.json` - TypeScript compiler settings for `src/` and `tests/`
- Create: `vitest.config.ts` - Node test runner configuration
- Modify: `.gitignore` - ignore build output, dependencies, local cache folders
- Modify: `README.md` - project overview, prerequisites, local development commands
- Create: `src/index.ts` - entrypoint that composes stores, managers, handlers, and stdio transport
- Create: `src/types.ts` - shared domain types for config, jobs, sessions, doctor reports, and stream events
- Create: `src/paths.ts` - app data/config paths and directory bootstrap
- Create: `src/configStore.ts` - load/save runtime configuration and model presets
- Create: `src/stateStore.ts` - persist thin session/job metadata used by the MCP
- Create: `src/process.ts` - spawn helper for one-shot child process execution
- Create: `src/openclaude/resolveCommand.ts` - choose OpenClaude executable from env/config defaults
- Create: `src/openclaude/checkHealth.ts` - doctor report with GitHub guidance for missing or unhealthy OpenClaude
- Create: `src/openclaude/buildArgs.ts` - build sync/async CLI args and stream control payloads
- Create: `src/openclaude/runSync.ts` - synchronous execution path for quick requests
- Create: `src/openclaude/streamParser.ts` - NDJSON parser that turns OpenClaude stream output into typed events
- Create: `src/jobManager.ts` - async job lifecycle, process registry, pending approval state, cancellation, recovery hooks
- Create: `src/toolDefinitions.ts` - MCP tool metadata and JSON schemas
- Create: `src/handlers.ts` - tool business logic for onboarding, execution, jobs, permissions, and admin functions
- Create: `src/mcpServer.ts` - MCP request routing and stdio server bootstrap
- Create: `docs/gemini-cli-setup.md` - operational setup and tool-choice guide for Gemini CLI users
- Create: `tests/configStore.test.ts` - config defaults and persistence coverage
- Create: `tests/stateStore.test.ts` - metadata store coverage
- Create: `tests/openclaude/checkHealth.test.ts` - command resolution and doctor outcomes
- Create: `tests/openclaude/runSync.test.ts` - sync argument building and output parsing
- Create: `tests/openclaude/streamParser.test.ts` - streamed event parsing coverage
- Create: `tests/jobManager.test.ts` - async job lifecycle, permissions, completion, cancellation
- Create: `tests/handlers.test.ts` - onboarding contract and tool-level orchestration coverage
- Create: `tests/mcpServer.test.ts` - dispatcher/server registration smoke coverage

### Task 1: Bootstrap The Node Project And Config Store

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Modify: `.gitignore`
- Create: `src/types.ts`
- Create: `src/paths.ts`
- Create: `src/configStore.ts`
- Test: `tests/configStore.test.ts`

- [ ] **Step 1: Create the project scaffold**

```json
// package.json
{
  "name": "openclaude-gemini-mcp",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "bin": {
    "openclaude-gemini-mcp": "./dist/index.js"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "dev": "tsx src/index.ts",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.29.0",
    "env-paths": "^3.0.0"
  },
  "devDependencies": {
    "@types/node": "^24.0.0",
    "tsx": "^4.20.3",
    "typescript": "^5.8.3",
    "vitest": "^3.2.4"
  }
}
```

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "dist",
    "rootDir": ".",
    "strict": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "types": ["node", "vitest/globals"]
  },
  "include": ["src/**/*.ts", "tests/**/*.ts", "vitest.config.ts"]
}
```

```ts
// vitest.config.ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"]
  }
});
```

```gitignore
# dependencies
node_modules/

# builds
dist/

# local analysis artifacts
.cache/
.serena/
```

- [ ] **Step 2: Install dependencies**

Run: `npm install`
Expected: `package-lock.json` is created and npm exits with code `0`

- [ ] **Step 3: Write the failing config store test**

```ts
// tests/configStore.test.ts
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
```

- [ ] **Step 4: Run the config store test and confirm it fails**

Run: `npm test -- tests/configStore.test.ts`
Expected: FAIL with module resolution errors for `src/configStore.ts`

- [ ] **Step 5: Implement the minimal config store and shared types**

```ts
// src/types.ts
export type ExecutionMode = "sync" | "async";
export type JobStatus =
  | "queued"
  | "running"
  | "waiting_for_confirmation"
  | "completed"
  | "failed"
  | "cancelled";

export interface ModelPreset {
  provider: string;
  model: string;
  description: string;
}

export interface ServerConfig {
  openclaudeCommand: string;
  defaultProvider?: string;
  defaultModel?: string;
  modelPresets: Record<string, ModelPreset>;
}

export interface PendingAction {
  requestId: string;
  toolName: string;
  summary: string;
  raw: unknown;
}

export interface JobRecord {
  id: string;
  sessionId: string;
  mode: ExecutionMode;
  status: JobStatus;
  prompt: string;
  workingDirectory?: string;
  createdAt: string;
  updatedAt: string;
  resultText?: string;
  errorMessage?: string;
  pendingAction?: PendingAction;
}

export interface SessionRecord {
  id: string;
  lastJobId?: string;
  updatedAt: string;
}

export interface PersistedState {
  jobs: Record<string, JobRecord>;
  sessions: Record<string, SessionRecord>;
}

export interface DoctorReport {
  status: "ok" | "openclaude_not_found" | "openclaude_not_healthy";
  command: string;
  detail: string;
  helpUrl: string;
}
```

```ts
// src/paths.ts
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
```

```ts
// src/configStore.ts
import { readFile, writeFile } from "node:fs/promises";
import { ensureAppDirectories, getConfigFilePath } from "./paths.js";
import type { ServerConfig } from "./types.js";

export const defaultConfig: ServerConfig = {
  openclaudeCommand: "openclaude",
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
```

- [ ] **Step 6: Re-run the config store test**

Run: `npm test -- tests/configStore.test.ts`
Expected: PASS with `2 passed`

- [ ] **Step 7: Commit the bootstrap and config store**

```bash
git add package.json package-lock.json tsconfig.json vitest.config.ts .gitignore src/types.ts src/paths.ts src/configStore.ts tests/configStore.test.ts
git commit -m "feat: scaffold mcp project and config store"
```

### Task 2: Persist Session And Job Metadata

**Files:**
- Modify: `src/types.ts`
- Create: `src/stateStore.ts`
- Test: `tests/stateStore.test.ts`

- [ ] **Step 1: Write the failing state store test**

```ts
// tests/stateStore.test.ts
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createStateStore } from "../src/stateStore.js";

describe("createStateStore", () => {
  it("returns an empty metadata document when the file is missing", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-state-"));
    const store = createStateStore(join(dir, "state.json"));

    await expect(store.read()).resolves.toEqual({ jobs: {}, sessions: {} });
  });

  it("upserts jobs and sessions and patches job status", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-state-"));
    const store = createStateStore(join(dir, "state.json"));

    await store.upsertSession({
      id: "session-1",
      lastJobId: "job-1",
      updatedAt: "2026-04-14T18:00:00.000Z"
    });

    await store.upsertJob({
      id: "job-1",
      sessionId: "session-1",
      mode: "async",
      status: "running",
      prompt: "scan repository",
      createdAt: "2026-04-14T18:00:00.000Z",
      updatedAt: "2026-04-14T18:00:00.000Z"
    });

    await store.patchJob("job-1", {
      status: "completed",
      resultText: "done",
      updatedAt: "2026-04-14T18:01:00.000Z"
    });

    const state = await store.read();

    expect(state.sessions["session-1"].lastJobId).toBe("job-1");
    expect(state.jobs["job-1"].status).toBe("completed");
    expect(state.jobs["job-1"].resultText).toBe("done");
  });
});
```

- [ ] **Step 2: Run the state store test and confirm it fails**

Run: `npm test -- tests/stateStore.test.ts`
Expected: FAIL with module resolution errors for `src/stateStore.ts`

- [ ] **Step 3: Implement the state store**

```ts
// src/stateStore.ts
import { readFile, writeFile } from "node:fs/promises";
import { ensureAppDirectories, getStateFilePath } from "./paths.js";
import type { JobRecord, PersistedState, SessionRecord } from "./types.js";

const defaultState: PersistedState = {
  jobs: {},
  sessions: {}
};

export function createStateStore(filePath = getStateFilePath()) {
  async function read(): Promise<PersistedState> {
    try {
      const raw = await readFile(filePath, "utf8");
      return JSON.parse(raw) as PersistedState;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return defaultState;
      }

      throw error;
    }
  }

  async function write(state: PersistedState): Promise<void> {
    await ensureAppDirectories(filePath);
    await writeFile(filePath, JSON.stringify(state, null, 2), "utf8");
  }

  return {
    read,
    write,
    async upsertSession(session: SessionRecord): Promise<void> {
      const state = await read();
      state.sessions[session.id] = session;
      await write(state);
    },
    async upsertJob(job: JobRecord): Promise<void> {
      const state = await read();
      state.jobs[job.id] = job;
      await write(state);
    },
    async patchJob(jobId: string, patch: Partial<JobRecord>): Promise<void> {
      const state = await read();
      const current = state.jobs[jobId];

      if (!current) {
        throw new Error(`Unknown job: ${jobId}`);
      }

      state.jobs[jobId] = { ...current, ...patch };
      await write(state);
    }
  };
}
```

- [ ] **Step 4: Re-run the state store test**

Run: `npm test -- tests/stateStore.test.ts`
Expected: PASS with `2 passed`

- [ ] **Step 5: Commit the metadata store**

```bash
git add src/stateStore.ts tests/stateStore.test.ts
git commit -m "feat: persist session and job metadata"
```

### Task 3: Detect OpenClaude And Report Health Clearly

**Files:**
- Create: `src/process.ts`
- Create: `src/openclaude/resolveCommand.ts`
- Create: `src/openclaude/checkHealth.ts`
- Test: `tests/openclaude/checkHealth.test.ts`

- [ ] **Step 1: Write the failing doctor tests**

```ts
// tests/openclaude/checkHealth.test.ts
import { describe, expect, it, vi } from "vitest";
import { defaultConfig } from "../../src/configStore.js";
import { createDoctorReport } from "../../src/openclaude/checkHealth.js";
import { resolveOpenClaudeCommand } from "../../src/openclaude/resolveCommand.js";

describe("resolveOpenClaudeCommand", () => {
  it("prefers OPENCLAUDE_COMMAND over saved config", () => {
    expect(
      resolveOpenClaudeCommand(defaultConfig, {
        OPENCLAUDE_COMMAND: "C:/tools/openclaude.cmd"
      })
    ).toBe("C:/tools/openclaude.cmd");
  });
});

describe("createDoctorReport", () => {
  it("reports a healthy OpenClaude executable", async () => {
    const run = vi.fn().mockResolvedValue({
      stdout: "openclaude 1.0.0",
      stderr: "",
      exitCode: 0,
      signal: null
    });

    const report = await createDoctorReport(defaultConfig, run);

    expect(report.status).toBe("ok");
    expect(report.detail).toContain("openclaude 1.0.0");
  });

  it("returns GitHub guidance when OpenClaude is missing", async () => {
    const missing = Object.assign(new Error("spawn ENOENT"), { code: "ENOENT" });
    const run = vi.fn().mockRejectedValue(missing);

    const report = await createDoctorReport(defaultConfig, run);

    expect(report.status).toBe("openclaude_not_found");
    expect(report.helpUrl).toBe("https://github.com/Gitlawb/openclaude");
  });

  it("marks the install unhealthy when version exits non-zero", async () => {
    const run = vi.fn().mockResolvedValue({
      stdout: "",
      stderr: "panic",
      exitCode: 1,
      signal: null
    });

    const report = await createDoctorReport(defaultConfig, run);

    expect(report.status).toBe("openclaude_not_healthy");
    expect(report.detail).toContain("panic");
  });
});
```

- [ ] **Step 2: Run the doctor tests and confirm they fail**

Run: `npm test -- tests/openclaude/checkHealth.test.ts`
Expected: FAIL with module resolution errors for `src/openclaude/checkHealth.ts`

- [ ] **Step 3: Implement the process helper, command resolver, and doctor**

```ts
// src/process.ts
import { spawn } from "node:child_process";

export interface SpawnResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: NodeJS.Signals | null;
}

export async function spawnAndCollect(
  command: string,
  args: string[],
  options: { cwd?: string; timeoutMs?: number } = {}
): Promise<SpawnResult> {
  return await new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      stdio: ["ignore", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";
    const timeout = options.timeoutMs
      ? setTimeout(() => child.kill("SIGTERM"), options.timeoutMs)
      : undefined;

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", reject);
    child.on("close", (exitCode, signal) => {
      if (timeout) {
        clearTimeout(timeout);
      }

      resolve({ stdout, stderr, exitCode, signal });
    });
  });
}
```

```ts
// src/openclaude/resolveCommand.ts
import type { ServerConfig } from "../types.js";

export function resolveOpenClaudeCommand(
  config: ServerConfig,
  env: NodeJS.ProcessEnv = process.env
): string {
  return env.OPENCLAUDE_COMMAND || config.openclaudeCommand || "openclaude";
}
```

```ts
// src/openclaude/checkHealth.ts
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
```

- [ ] **Step 4: Re-run the doctor tests**

Run: `npm test -- tests/openclaude/checkHealth.test.ts`
Expected: PASS with `4 passed`

- [ ] **Step 5: Commit the doctor path**

```bash
git add src/process.ts src/openclaude/resolveCommand.ts src/openclaude/checkHealth.ts tests/openclaude/checkHealth.test.ts
git commit -m "feat: add openclaude doctor checks"
```

### Task 4: Add The Synchronous Execution Path

**Files:**
- Create: `src/openclaude/buildArgs.ts`
- Create: `src/openclaude/runSync.ts`
- Test: `tests/openclaude/runSync.test.ts`

- [ ] **Step 1: Write the failing sync execution tests**

```ts
// tests/openclaude/runSync.test.ts
import { describe, expect, it, vi } from "vitest";
import { buildSyncArgs } from "../../src/openclaude/buildArgs.js";
import { runOpenClaudeSync } from "../../src/openclaude/runSync.js";

describe("buildSyncArgs", () => {
  it("builds print mode args with resume and model overrides", () => {
    expect(
      buildSyncArgs({
        prompt: "summarize the repository",
        resume: "session-1",
        provider: "anthropic",
        model: "claude-3-7-sonnet"
      })
    ).toEqual([
      "-p",
      "summarize the repository",
      "--output-format",
      "json",
      "--resume",
      "session-1",
      "--provider",
      "anthropic",
      "--model",
      "claude-3-7-sonnet"
    ]);
  });
});

describe("runOpenClaudeSync", () => {
  it("parses structured json output", async () => {
    const run = vi.fn().mockResolvedValue({
      stdout: JSON.stringify({
        session_id: "session-1",
        result: "analysis complete"
      }),
      stderr: "",
      exitCode: 0,
      signal: null
    });

    const result = await runOpenClaudeSync(
      {
        command: "openclaude",
        prompt: "summarize the repository"
      },
      run
    );

    expect(result.sessionId).toBe("session-1");
    expect(result.resultText).toBe("analysis complete");
  });

  it("falls back to raw text when stdout is not json", async () => {
    const run = vi.fn().mockResolvedValue({
      stdout: "plain text result",
      stderr: "",
      exitCode: 0,
      signal: null
    });

    const result = await runOpenClaudeSync(
      {
        command: "openclaude",
        prompt: "echo a plain result"
      },
      run
    );

    expect(result.resultText).toBe("plain text result");
  });
});
```

- [ ] **Step 2: Run the sync execution tests and confirm they fail**

Run: `npm test -- tests/openclaude/runSync.test.ts`
Expected: FAIL with module resolution errors for `src/openclaude/buildArgs.ts`

- [ ] **Step 3: Implement sync arg building and sync execution**

```ts
// src/openclaude/buildArgs.ts
export interface SyncArgsInput {
  prompt: string;
  sessionId?: string;
  resume?: string;
  provider?: string;
  model?: string;
}

export interface AsyncArgsInput extends SyncArgsInput {
  permissionMode?: "default" | "acceptEdits";
}

export function buildSyncArgs(input: SyncArgsInput): string[] {
  const args = ["-p", input.prompt, "--output-format", "json"];

  if (input.sessionId) {
    args.push("--session-id", input.sessionId);
  }

  if (input.resume) {
    args.push("--resume", input.resume);
  }

  if (input.provider) {
    args.push("--provider", input.provider);
  }

  if (input.model) {
    args.push("--model", input.model);
  }

  return args;
}

export function buildAsyncArgs(input: AsyncArgsInput): string[] {
  const args = [
    "-p",
    "--input-format",
    "stream-json",
    "--output-format",
    "stream-json",
    "--verbose"
  ];

  if (input.sessionId) {
    args.push("--session-id", input.sessionId);
  }

  if (input.resume) {
    args.push("--resume", input.resume);
  }

  if (input.provider) {
    args.push("--provider", input.provider);
  }

  if (input.model) {
    args.push("--model", input.model);
  }

  if (input.permissionMode) {
    args.push("--permission-mode", input.permissionMode);
  }

  return args;
}

export function createUserPromptLine(prompt: string, sessionId: string): string {
  return `${JSON.stringify({
    type: "user",
    session_id: sessionId,
    message: {
      role: "user",
      content: prompt
    },
    parent_tool_use_id: null
  })}\n`;
}

export function createPermissionResponseLine(
  requestId: string,
  toolUseId: string,
  decision: "allow" | "deny",
  message = "Denied by MCP caller"
): string {
  const payload =
    decision === "allow"
      ? { behavior: "allow", updatedInput: {}, toolUseID: toolUseId }
      : { behavior: "deny", message, interrupt: false, toolUseID: toolUseId };

  return `${JSON.stringify({
    type: "control_response",
    subtype: "success",
    request_id: requestId,
    payload
  })}\n`;
}

export function createInterruptLine(): string {
  return `${JSON.stringify({
    type: "control_request",
    subtype: "interrupt"
  })}\n`;
}
```

```ts
// src/openclaude/runSync.ts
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
```

- [ ] **Step 4: Re-run the sync execution tests**

Run: `npm test -- tests/openclaude/runSync.test.ts`
Expected: PASS with `3 passed`

- [ ] **Step 5: Commit the sync execution path**

```bash
git add src/openclaude/buildArgs.ts src/openclaude/runSync.ts tests/openclaude/runSync.test.ts
git commit -m "feat: add sync openclaude execution"
```

### Task 5: Parse Stream-JSON Events From OpenClaude

**Files:**
- Modify: `src/types.ts`
- Create: `src/openclaude/streamParser.ts`
- Test: `tests/openclaude/streamParser.test.ts`

- [ ] **Step 1: Extend shared stream event types**

```ts
// append to src/types.ts
export type OpenClaudeStreamEvent =
  | { kind: "session"; sessionId: string }
  | { kind: "preview"; text: string }
  | {
      kind: "permission";
      requestId: string;
      toolUseId: string;
      toolName: string;
      summary: string;
      raw: unknown;
    }
  | { kind: "result"; sessionId?: string; resultText: string; raw: unknown }
  | { kind: "error"; message: string; raw: unknown };
```

- [ ] **Step 2: Write the failing stream parser tests**

```ts
// tests/openclaude/streamParser.test.ts
import { describe, expect, it } from "vitest";
import { createOpenClaudeStreamParser } from "../../src/openclaude/streamParser.js";
import type { OpenClaudeStreamEvent } from "../../src/types.js";

describe("createOpenClaudeStreamParser", () => {
  it("parses session updates and permissions", () => {
    const events: OpenClaudeStreamEvent[] = [];
    const parser = createOpenClaudeStreamParser((event) => events.push(event));

    parser.push(
      [
        JSON.stringify({
          type: "system",
          subtype: "session_state_changed",
          session_id: "session-1"
        }),
        JSON.stringify({
          type: "control_request",
          subtype: "can_use_tool",
          request_id: "req-1",
          tool_name: "Bash",
          tool_use_id: "tool-1",
          tool_input: { command: "git status" }
        })
      ].join("\n") + "\n"
    );

    expect(events).toEqual([
      { kind: "session", sessionId: "session-1" },
      {
        kind: "permission",
        requestId: "req-1",
        toolUseId: "tool-1",
        toolName: "Bash",
        summary: "git status",
        raw: {
          type: "control_request",
          subtype: "can_use_tool",
          request_id: "req-1",
          tool_name: "Bash",
          tool_use_id: "tool-1",
          tool_input: { command: "git status" }
        }
      }
    ]);
  });

  it("buffers partial lines and emits final results", () => {
    const events: OpenClaudeStreamEvent[] = [];
    const parser = createOpenClaudeStreamParser((event) => events.push(event));

    parser.push('{"type":"result","session_id":"session-2","result":"done"}');
    parser.push("\n");

    expect(events).toEqual([
      {
        kind: "result",
        sessionId: "session-2",
        resultText: "done",
        raw: { type: "result", session_id: "session-2", result: "done" }
      }
    ]);
  });
});
```

- [ ] **Step 3: Run the stream parser tests and confirm they fail**

Run: `npm test -- tests/openclaude/streamParser.test.ts`
Expected: FAIL with module resolution errors for `src/openclaude/streamParser.ts`

- [ ] **Step 4: Implement the stream parser**

```ts
// src/openclaude/streamParser.ts
import type { OpenClaudeStreamEvent } from "../types.js";

export function createOpenClaudeStreamParser(
  onEvent: (event: OpenClaudeStreamEvent) => void
) {
  let buffer = "";

  function handleLine(line: string): void {
    if (!line.trim()) {
      return;
    }

    const raw = JSON.parse(line);

    if (raw.type === "system" && raw.subtype === "session_state_changed" && raw.session_id) {
      onEvent({ kind: "session", sessionId: raw.session_id });
      return;
    }

    if (raw.type === "control_request" && raw.subtype === "can_use_tool") {
      onEvent({
        kind: "permission",
        requestId: raw.request_id,
        toolUseId: raw.tool_use_id,
        toolName: raw.tool_name,
        summary: raw.tool_input?.command ?? raw.tool_name,
        raw
      });
      return;
    }

    if (raw.type === "assistant" && typeof raw.text === "string") {
      onEvent({ kind: "preview", text: raw.text });
      return;
    }

    if (raw.type === "result") {
      onEvent({
        kind: "result",
        sessionId: raw.session_id,
        resultText: raw.result ?? raw.text ?? "",
        raw
      });
      return;
    }

    if (raw.type === "error") {
      onEvent({
        kind: "error",
        message: raw.message ?? "Unknown stream error",
        raw
      });
    }
  }

  return {
    push(chunk: string): void {
      buffer += chunk;

      while (true) {
        const nextBreak = buffer.indexOf("\n");

        if (nextBreak === -1) {
          break;
        }

        const line = buffer.slice(0, nextBreak);
        buffer = buffer.slice(nextBreak + 1);
        handleLine(line);
      }
    },
    flush(): void {
      if (buffer.trim()) {
        handleLine(buffer);
      }

      buffer = "";
    }
  };
}
```

- [ ] **Step 5: Re-run the stream parser tests**

Run: `npm test -- tests/openclaude/streamParser.test.ts`
Expected: PASS with `2 passed`

- [ ] **Step 6: Commit the stream parser**

```bash
git add src/types.ts src/openclaude/streamParser.ts tests/openclaude/streamParser.test.ts
git commit -m "feat: parse openclaude stream json events"
```

### Task 6: Manage Async Jobs And Permission Bridging

**Files:**
- Create: `src/jobManager.ts`
- Test: `tests/jobManager.test.ts`

- [ ] **Step 1: Write the failing async job manager tests**

```ts
// tests/jobManager.test.ts
import { PassThrough } from "node:stream";
import { EventEmitter } from "node:events";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { defaultConfig } from "../src/configStore.js";
import { createJobManager } from "../src/jobManager.js";
import { createStateStore } from "../src/stateStore.js";

class FakeChild extends EventEmitter {
  stdin = new PassThrough();
  stdout = new PassThrough();
  stderr = new PassThrough();
  killed = false;

  kill(): boolean {
    this.killed = true;
    this.emit("close", 0, null);
    return true;
  }
}

describe("createJobManager", () => {
  it("tracks permission requests and approval responses", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-jobs-"));
    const stateStore = createStateStore(join(dir, "state.json"));
    const child = new FakeChild();
    const spawnProcess = vi.fn().mockReturnValue(child);

    const manager = createJobManager({
      config: defaultConfig,
      stateStore,
      doctor: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      }),
      spawnProcess,
      now: () => "2026-04-14T18:00:00.000Z"
    });

    const started = await manager.startAsyncJob({
      prompt: "inspect the repository",
      workingDirectory: process.cwd()
    });

    child.stdout.write(
      `${JSON.stringify({
        type: "control_request",
        subtype: "can_use_tool",
        request_id: "req-1",
        tool_name: "Bash",
        tool_use_id: "tool-1",
        tool_input: { command: "git status" }
      })}\n`
    );

    const waiting = await manager.getJobStatus(started.jobId);
    expect(waiting.status).toBe("waiting_for_confirmation");
    expect(waiting.pendingAction?.summary).toBe("git status");

    await manager.approveAction(started.jobId);

    const stdinOutput = child.stdin.read()?.toString("utf8") ?? "";
    expect(stdinOutput).toContain('"behavior":"allow"');
  });

  it("marks jobs complete when a result event arrives", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-jobs-"));
    const stateStore = createStateStore(join(dir, "state.json"));
    const child = new FakeChild();
    const spawnProcess = vi.fn().mockReturnValue(child);

    const manager = createJobManager({
      config: defaultConfig,
      stateStore,
      doctor: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      }),
      spawnProcess,
      now: () => "2026-04-14T18:00:00.000Z"
    });

    const started = await manager.startAsyncJob({
      prompt: "inspect the repository",
      workingDirectory: process.cwd()
    });

    child.stdout.write(
      `${JSON.stringify({
        type: "result",
        session_id: started.sessionId,
        result: "analysis complete"
      })}\n`
    );

    const result = await manager.getJobResult(started.jobId);
    expect(result.status).toBe("completed");
    expect(result.resultText).toBe("analysis complete");
  });

  it("writes an interrupt and marks the job cancelled", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-jobs-"));
    const stateStore = createStateStore(join(dir, "state.json"));
    const child = new FakeChild();
    const spawnProcess = vi.fn().mockReturnValue(child);

    const manager = createJobManager({
      config: defaultConfig,
      stateStore,
      doctor: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      }),
      spawnProcess,
      now: () => "2026-04-14T18:00:00.000Z"
    });

    const started = await manager.startAsyncJob({
      prompt: "inspect the repository",
      workingDirectory: process.cwd()
    });

    await manager.cancelJob(started.jobId);

    const state = await manager.getJobStatus(started.jobId);
    const stdinOutput = child.stdin.read()?.toString("utf8") ?? "";

    expect(stdinOutput).toContain('"subtype":"interrupt"');
    expect(state.status).toBe("cancelled");
  });

  it("marks the job failed when the child exits before a result", async () => {
    const dir = await mkdtemp(join(tmpdir(), "openclaude-jobs-"));
    const stateStore = createStateStore(join(dir, "state.json"));
    const child = new FakeChild();
    const spawnProcess = vi.fn().mockReturnValue(child);

    const manager = createJobManager({
      config: defaultConfig,
      stateStore,
      doctor: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      }),
      spawnProcess,
      now: () => "2026-04-14T18:00:00.000Z"
    });

    const started = await manager.startAsyncJob({
      prompt: "inspect the repository",
      workingDirectory: process.cwd()
    });

    child.emit("close", 1, null);

    const state = await manager.getJobStatus(started.jobId);
    expect(state.status).toBe("failed");
    expect(state.errorMessage).toBe("openclaude_process_exited");
  });
});
```

- [ ] **Step 2: Run the async job manager tests and confirm they fail**

Run: `npm test -- tests/jobManager.test.ts`
Expected: FAIL with module resolution errors for `src/jobManager.ts`

- [ ] **Step 3: Implement the async job manager**

```ts
// src/jobManager.ts
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import type { ServerConfig, JobRecord } from "./types.js";
import { createInterruptLine, createPermissionResponseLine, createUserPromptLine, buildAsyncArgs } from "./openclaude/buildArgs.js";
import { createOpenClaudeStreamParser } from "./openclaude/streamParser.js";
import type { createStateStore } from "./stateStore.js";

interface JobManagerDependencies {
  config: ServerConfig;
  stateStore: ReturnType<typeof createStateStore>;
  doctor: () => Promise<{
    status: "ok" | "openclaude_not_found" | "openclaude_not_healthy";
    command: string;
    detail: string;
    helpUrl: string;
  }>;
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
        updatedAt: now()
      };

      children.set(jobId, child);
      await stateStore.upsertJob(record);
      await stateStore.upsertSession({
        id: sessionId,
        lastJobId: jobId,
        updatedAt: now()
      });

      const parser = createOpenClaudeStreamParser(async (event) => {
        if (event.kind === "permission") {
          await stateStore.patchJob(jobId, {
            status: "waiting_for_confirmation",
            pendingAction: {
              requestId: event.requestId,
              toolName: event.toolName,
              summary: event.summary,
              raw: event.raw
            },
            updatedAt: now()
          });
          return;
        }

        if (event.kind === "result") {
          await stateStore.patchJob(jobId, {
            status: "completed",
            resultText: event.resultText,
            pendingAction: undefined,
            updatedAt: now()
          });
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

      child.stdin.write(
        createPermissionResponseLine(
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

      child.stdin.write(
        createPermissionResponseLine(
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
        child.kill("SIGTERM");
      }

      await stateStore.patchJob(jobId, {
        status: "cancelled",
        updatedAt: now()
      });
    },

    async listSessions() {
      const state = await stateStore.read();
      return Object.values(state.sessions).sort((left, right) =>
        right.updatedAt.localeCompare(left.updatedAt)
      );
    }
  };
}
```

- [ ] **Step 4: Re-run the async job manager tests**

Run: `npm test -- tests/jobManager.test.ts`
Expected: PASS with `4 passed`

- [ ] **Step 5: Commit the async job manager**

```bash
git add src/jobManager.ts tests/jobManager.test.ts
git commit -m "feat: add async job orchestration"
```

### Task 7: Add MCP Tool Definitions And Business Handlers

**Files:**
- Create: `src/toolDefinitions.ts`
- Create: `src/handlers.ts`
- Test: `tests/handlers.test.ts`

- [ ] **Step 1: Write the failing handler tests**

```ts
// tests/handlers.test.ts
import { describe, expect, it, vi } from "vitest";
import { defaultConfig } from "../src/configStore.js";
import { createHandlers } from "../src/handlers.js";

describe("createHandlers", () => {
  it("returns an onboarding control manual with sync and async guidance", async () => {
    const handlers = createHandlers({
      configStore: {
        load: vi.fn().mockResolvedValue(defaultConfig),
        save: vi.fn()
      },
      stateStore: {
        read: vi.fn().mockResolvedValue({ jobs: {}, sessions: {} }),
        upsertSession: vi.fn(),
        upsertJob: vi.fn(),
        patchJob: vi.fn()
      },
      jobManager: {
        startAsyncJob: vi.fn(),
        getJobStatus: vi.fn(),
        getJobResult: vi.fn(),
        approveAction: vi.fn(),
        denyAction: vi.fn(),
        cancelJob: vi.fn(),
        listSessions: vi.fn().mockResolvedValue([])
      },
      runOpenClaudeSync: vi.fn().mockResolvedValue({
        sessionId: "session-1",
        resultText: "done",
        raw: {}
      }),
      createDoctorReport: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      })
    });

    const onboarding = await handlers.openclaude_onboard({});

    expect(onboarding.instructions).toContain("run_sync for quick, low-risk, short requests");
    expect(onboarding.instructions).toContain("run_async for long or tool-using work");
    expect(onboarding.installPolicy).toContain("consult the OpenClaude GitHub repository");
  });

  it("stores provider changes and lists model presets", async () => {
    const save = vi.fn();
    const handlers = createHandlers({
      configStore: {
        load: vi.fn().mockResolvedValue(defaultConfig),
        save
      },
      stateStore: {
        read: vi.fn().mockResolvedValue({ jobs: {}, sessions: {} }),
        upsertSession: vi.fn(),
        upsertJob: vi.fn(),
        patchJob: vi.fn()
      },
      jobManager: {
        startAsyncJob: vi.fn(),
        getJobStatus: vi.fn(),
        getJobResult: vi.fn(),
        approveAction: vi.fn(),
        denyAction: vi.fn(),
        cancelJob: vi.fn(),
        listSessions: vi.fn().mockResolvedValue([])
      },
      runOpenClaudeSync: vi.fn(),
      createDoctorReport: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      })
    });

    const models = await handlers.openclaude_list_models({});
    expect(models.presets.default.provider).toBe("anthropic");

    await handlers.openclaude_set_provider({ defaultProvider: "openai" });
    expect(save).toHaveBeenCalled();
  });

  it("resumes a prior session in async mode with config defaults", async () => {
    const startAsyncJob = vi.fn().mockResolvedValue({
      jobId: "job-1",
      sessionId: "session-1"
    });
    const handlers = createHandlers({
      configStore: {
        load: vi.fn().mockResolvedValue({
          ...defaultConfig,
          defaultProvider: "anthropic",
          defaultModel: "claude-3-7-sonnet"
        }),
        save: vi.fn()
      },
      stateStore: {
        read: vi.fn().mockResolvedValue({ jobs: {}, sessions: {} }),
        upsertSession: vi.fn(),
        upsertJob: vi.fn(),
        patchJob: vi.fn()
      },
      jobManager: {
        startAsyncJob,
        getJobStatus: vi.fn(),
        getJobResult: vi.fn(),
        approveAction: vi.fn(),
        denyAction: vi.fn(),
        cancelJob: vi.fn(),
        listSessions: vi.fn().mockResolvedValue([])
      },
      runOpenClaudeSync: vi.fn(),
      createDoctorReport: vi.fn().mockResolvedValue({
        status: "ok",
        command: "openclaude",
        detail: "healthy",
        helpUrl: "https://github.com/Gitlawb/openclaude"
      })
    });

    await handlers.openclaude_resume_session({
      sessionId: "session-1",
      prompt: "continue the analysis",
      mode: "async"
    });

    expect(startAsyncJob).toHaveBeenCalledWith({
      sessionId: "session-1",
      resume: "session-1",
      prompt: "continue the analysis",
      workingDirectory: undefined,
      provider: "anthropic",
      model: "claude-3-7-sonnet"
    });
  });
});
```

- [ ] **Step 2: Run the handler tests and confirm they fail**

Run: `npm test -- tests/handlers.test.ts`
Expected: FAIL with module resolution errors for `src/handlers.ts`

- [ ] **Step 3: Implement tool definitions and handlers**

```ts
// src/toolDefinitions.ts
export const TOOL_DEFINITIONS = [
  {
    name: "openclaude_onboard",
    description: "Return the OpenClaude control model and tool-choice guidance.",
    inputSchema: { type: "object", additionalProperties: false }
  },
  {
    name: "openclaude_run_sync",
    description: "Run a short OpenClaude request synchronously.",
    inputSchema: {
      type: "object",
      required: ["prompt"],
      properties: {
        prompt: { type: "string" },
        workingDirectory: { type: "string" },
        sessionId: { type: "string" },
        resume: { type: "string" },
        provider: { type: "string" },
        model: { type: "string" }
      },
      additionalProperties: false
    }
  },
  {
    name: "openclaude_run_async",
    description: "Start a long-running OpenClaude job and return a job_id.",
    inputSchema: {
      type: "object",
      required: ["prompt"],
      properties: {
        prompt: { type: "string" },
        workingDirectory: { type: "string" },
        sessionId: { type: "string" },
        resume: { type: "string" },
        provider: { type: "string" },
        model: { type: "string" }
      },
      additionalProperties: false
    }
  },
  { name: "openclaude_resume_session", description: "Continue a previous session via sync or async mode.", inputSchema: { type: "object", required: ["sessionId", "prompt", "mode"], properties: { sessionId: { type: "string" }, prompt: { type: "string" }, mode: { type: "string", enum: ["sync", "async"] } }, additionalProperties: false } },
  { name: "openclaude_job_status", description: "Inspect the current state of a job.", inputSchema: { type: "object", required: ["jobId"], properties: { jobId: { type: "string" } }, additionalProperties: false } },
  { name: "openclaude_job_result", description: "Fetch the final result of a completed job.", inputSchema: { type: "object", required: ["jobId"], properties: { jobId: { type: "string" } }, additionalProperties: false } },
  { name: "openclaude_job_cancel", description: "Cancel a running job.", inputSchema: { type: "object", required: ["jobId"], properties: { jobId: { type: "string" } }, additionalProperties: false } },
  { name: "openclaude_pending_action", description: "Return the pending approval request for a job.", inputSchema: { type: "object", required: ["jobId"], properties: { jobId: { type: "string" } }, additionalProperties: false } },
  { name: "openclaude_approve_action", description: "Approve the current pending action for a job.", inputSchema: { type: "object", required: ["jobId"], properties: { jobId: { type: "string" } }, additionalProperties: false } },
  { name: "openclaude_deny_action", description: "Deny the current pending action for a job.", inputSchema: { type: "object", required: ["jobId"], properties: { jobId: { type: "string" }, message: { type: "string" } }, additionalProperties: false } },
  { name: "openclaude_list_models", description: "List configured provider/model presets.", inputSchema: { type: "object", additionalProperties: false } },
  { name: "openclaude_provider_info", description: "Inspect the currently selected provider defaults.", inputSchema: { type: "object", additionalProperties: false } },
  { name: "openclaude_set_provider", description: "Change the default provider and optional default model.", inputSchema: { type: "object", required: ["defaultProvider"], properties: { defaultProvider: { type: "string" }, defaultModel: { type: "string" } }, additionalProperties: false } },
  { name: "openclaude_doctor", description: "Check whether OpenClaude is installed and healthy.", inputSchema: { type: "object", additionalProperties: false } },
  { name: "openclaude_session_list", description: "List known sessions from the MCP metadata store.", inputSchema: { type: "object", additionalProperties: false } }
];
```

```ts
// src/handlers.ts
import { randomUUID } from "node:crypto";
import type { createConfigStore } from "./configStore.js";
import type { createStateStore } from "./stateStore.js";
import type { createJobManager } from "./jobManager.js";
import type { RunOpenClaudeSyncInput, RunOpenClaudeSyncResult } from "./openclaude/runSync.js";

interface HandlerDependencies {
  configStore: ReturnType<typeof createConfigStore>;
  stateStore: ReturnType<typeof createStateStore>;
  jobManager: ReturnType<typeof createJobManager>;
  runOpenClaudeSync: (
    input: RunOpenClaudeSyncInput
  ) => Promise<RunOpenClaudeSyncResult>;
  createDoctorReport: () => Promise<{
    status: "ok" | "openclaude_not_found" | "openclaude_not_healthy";
    command: string;
    detail: string;
    helpUrl: string;
  }>;
}

export function createHandlers({
  configStore,
  stateStore,
  jobManager,
  runOpenClaudeSync,
  createDoctorReport
}: HandlerDependencies) {
  return {
    async openclaude_onboard() {
      const config = await configStore.load();
      const doctor = await createDoctorReport();

      return {
        health: doctor,
        command: config.openclaudeCommand,
        installPolicy:
          "This MCP does not install OpenClaude. If OpenClaude is missing or unhealthy, consult the OpenClaude GitHub repository.",
        identities:
          "session_id is conversational continuity. job_id is operational tracking for async work.",
        instructions: [
          "1. run_sync for quick, low-risk, short requests",
          "2. run_async for long or tool-using work",
          "3. check job status while async work is running",
          "4. inspect pending action details if confirmation is required",
          "5. approve or deny explicitly",
          "6. fetch the final result when complete",
          "7. use session resume when continuing a prior thread"
        ].join("\n"),
        permissionFlow:
          "OpenClaude emits control_request messages during async work. The MCP records them as pending actions and waits for openclaude_approve_action or openclaude_deny_action."
      };
    },

    async openclaude_run_sync(input: {
      prompt: string;
      workingDirectory?: string;
      sessionId?: string;
      resume?: string;
      provider?: string;
      model?: string;
    }) {
      const config = await configStore.load();
      const doctor = await createDoctorReport();

      if (doctor.status !== "ok") {
        return doctor;
      }

      const sessionId = input.sessionId ?? input.resume ?? randomUUID();
      const result = await runOpenClaudeSync({
        command: doctor.command,
        prompt: input.prompt,
        workingDirectory: input.workingDirectory,
        sessionId,
        resume: input.resume,
        provider: input.provider ?? config.defaultProvider,
        model: input.model ?? config.defaultModel
      });

      await stateStore.upsertSession({
        id: result.sessionId ?? sessionId,
        lastJobId: undefined,
        updatedAt: new Date().toISOString()
      });

      return {
        mode: "sync",
        sessionId: result.sessionId ?? sessionId,
        result: result.resultText
      };
    },

    async openclaude_run_async(input: {
      prompt: string;
      workingDirectory?: string;
      sessionId?: string;
      resume?: string;
      provider?: string;
      model?: string;
    }) {
      const config = await configStore.load();
      return await jobManager.startAsyncJob({
        ...input,
        provider: input.provider ?? config.defaultProvider,
        model: input.model ?? config.defaultModel
      });
    },

    async openclaude_resume_session(input: {
      sessionId: string;
      prompt: string;
      mode: "sync" | "async";
      workingDirectory?: string;
      provider?: string;
      model?: string;
    }) {
      if (input.mode === "sync") {
        return await this.openclaude_run_sync({
          prompt: input.prompt,
          workingDirectory: input.workingDirectory,
          resume: input.sessionId,
          sessionId: input.sessionId,
          provider: input.provider,
          model: input.model
        });
      }

      return await this.openclaude_run_async({
        prompt: input.prompt,
        workingDirectory: input.workingDirectory,
        resume: input.sessionId,
        sessionId: input.sessionId,
        provider: input.provider,
        model: input.model
      });
    },

    async openclaude_job_status(input: { jobId: string }) {
      return await jobManager.getJobStatus(input.jobId);
    },

    async openclaude_job_result(input: { jobId: string }) {
      return await jobManager.getJobResult(input.jobId);
    },

    async openclaude_job_cancel(input: { jobId: string }) {
      await jobManager.cancelJob(input.jobId);
      return { status: "cancelled", jobId: input.jobId };
    },

    async openclaude_pending_action(input: { jobId: string }) {
      const job = await jobManager.getJobStatus(input.jobId);
      return job.pendingAction ?? null;
    },

    async openclaude_approve_action(input: { jobId: string }) {
      await jobManager.approveAction(input.jobId);
      return { status: "running", jobId: input.jobId };
    },

    async openclaude_deny_action(input: { jobId: string; message?: string }) {
      await jobManager.denyAction(input.jobId, input.message);
      return { status: "running", jobId: input.jobId };
    },

    async openclaude_list_models() {
      const config = await configStore.load();
      return { presets: config.modelPresets };
    },

    async openclaude_provider_info() {
      const config = await configStore.load();
      return {
        defaultProvider: config.defaultProvider,
        defaultModel: config.defaultModel,
        command: config.openclaudeCommand
      };
    },

    async openclaude_set_provider(input: {
      defaultProvider: string;
      defaultModel?: string;
    }) {
      const config = await configStore.load();
      const nextConfig = {
        ...config,
        defaultProvider: input.defaultProvider,
        defaultModel: input.defaultModel ?? config.defaultModel
      };
      await configStore.save(nextConfig);
      return nextConfig;
    },

    async openclaude_doctor() {
      return await createDoctorReport();
    },

    async openclaude_session_list() {
      return await jobManager.listSessions();
    }
  };
}
```

- [ ] **Step 4: Re-run the handler tests**

Run: `npm test -- tests/handlers.test.ts`
Expected: PASS with `3 passed`

- [ ] **Step 5: Commit the handlers**

```bash
git add src/toolDefinitions.ts src/handlers.ts tests/handlers.test.ts
git commit -m "feat: add mcp tool handlers"
```

### Task 8: Wire The MCP Server And Publish Operator Docs

**Files:**
- Create: `src/mcpServer.ts`
- Create: `src/index.ts`
- Modify: `README.md`
- Create: `docs/gemini-cli-setup.md`
- Test: `tests/mcpServer.test.ts`

- [ ] **Step 1: Write the failing MCP server smoke tests**

```ts
// tests/mcpServer.test.ts
import { describe, expect, it, vi } from "vitest";
import { TOOL_DEFINITIONS } from "../src/toolDefinitions.js";
import { createToolCallDispatcher } from "../src/mcpServer.js";

describe("createToolCallDispatcher", () => {
  it("lists the full tool catalog", () => {
    const dispatcher = createToolCallDispatcher({
      openclaude_onboard: vi.fn(),
      openclaude_run_sync: vi.fn(),
      openclaude_run_async: vi.fn(),
      openclaude_resume_session: vi.fn(),
      openclaude_job_status: vi.fn(),
      openclaude_job_result: vi.fn(),
      openclaude_job_cancel: vi.fn(),
      openclaude_pending_action: vi.fn(),
      openclaude_approve_action: vi.fn(),
      openclaude_deny_action: vi.fn(),
      openclaude_list_models: vi.fn(),
      openclaude_provider_info: vi.fn(),
      openclaude_set_provider: vi.fn(),
      openclaude_doctor: vi.fn(),
      openclaude_session_list: vi.fn()
    });

    expect(dispatcher.listTools()).toEqual(TOOL_DEFINITIONS);
  });

  it("routes a tool call and wraps the payload as MCP content", async () => {
    const dispatcher = createToolCallDispatcher({
      openclaude_onboard: vi.fn().mockResolvedValue({ status: "ok" })
    } as never);

    const result = await dispatcher.callTool("openclaude_onboard", {});

    expect(result.content[0].type).toBe("text");
    expect(result.content[0].text).toContain('"status":"ok"');
  });
});
```

- [ ] **Step 2: Run the MCP server smoke tests and confirm they fail**

Run: `npm test -- tests/mcpServer.test.ts`
Expected: FAIL with module resolution errors for `src/mcpServer.ts`

- [ ] **Step 3: Implement the MCP server runtime**

```ts
// src/mcpServer.ts
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema
} from "@modelcontextprotocol/sdk/types.js";
import { TOOL_DEFINITIONS } from "./toolDefinitions.js";

export function createToolCallDispatcher(
  handlers: Record<string, (args: Record<string, unknown>) => Promise<unknown>>
) {
  return {
    listTools() {
      return TOOL_DEFINITIONS;
    },
    async callTool(name: string, args: Record<string, unknown>) {
      const handler = handlers[name];
      if (!handler) {
        throw new Error(`Unknown tool: ${name}`);
      }

      const payload = await handler(args);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(payload, null, 2)
          }
        ]
      };
    }
  };
}

export async function startMcpServer(
  handlers: Record<string, (args: Record<string, unknown>) => Promise<unknown>>
) {
  const dispatcher = createToolCallDispatcher(handlers);
  const server = new Server(
    { name: "openclaude-gemini-mcp", version: "0.1.0" },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: dispatcher.listTools()
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) =>
    dispatcher.callTool(request.params.name, (request.params.arguments ?? {}) as Record<string, unknown>)
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
```

```ts
// src/index.ts
import { createConfigStore } from "./configStore.js";
import { createHandlers } from "./handlers.js";
import { createJobManager } from "./jobManager.js";
import { startMcpServer } from "./mcpServer.js";
import { createDoctorReport } from "./openclaude/checkHealth.js";
import { runOpenClaudeSync } from "./openclaude/runSync.js";
import { createStateStore } from "./stateStore.js";

async function main(): Promise<void> {
  const configStore = createConfigStore();
  const stateStore = createStateStore();
  const config = await configStore.load();
  const doctor = async () => createDoctorReport(await configStore.load());
  const jobManager = createJobManager({
    config,
    stateStore,
    doctor
  });
  const handlers = createHandlers({
    configStore,
    stateStore,
    jobManager,
    runOpenClaudeSync,
    createDoctorReport: doctor
  });

  await startMcpServer(handlers as Record<string, (args: Record<string, unknown>) => Promise<unknown>>);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

- [ ] **Step 4: Document local usage and Gemini CLI setup**

````md
// README.md
# GeminiTurboWithOpenClaude

Node.js MCP wrapper that lets Gemini CLI delegate work to OpenClaude with explicit sync, async, and approval control.

## Requirements

- Node.js 20+
- A working `openclaude` command already available on the machine

This project does not install OpenClaude. If the command is missing or unhealthy, consult the OpenClaude GitHub repository: <https://github.com/Gitlawb/openclaude>.

## Development

```bash
npm install
npm test
npm run build
```

## Run

```bash
node dist/index.js
```
````

````md
// docs/gemini-cli-setup.md
# Gemini CLI Setup

## MCP Configuration

Add this server to `~/.gemini/settings.json`:

```json
{
  "mcpServers": {
    "openclaude": {
      "command": "node",
      "args": ["D:/GitHub/GeminiTurboWithOpenClaude/dist/index.js"]
    }
  }
}
```

## Decision Rules

1. Use `openclaude_run_sync` for quick, low-risk, short requests.
2. Use `openclaude_run_async` for long work, tool usage, edits, or anything likely to require confirmation.
3. Poll `openclaude_job_status` while async work is running.
4. If status is `waiting_for_confirmation`, call `openclaude_pending_action`.
5. Approve with `openclaude_approve_action` or deny with `openclaude_deny_action`.
6. Call `openclaude_job_result` when the job reaches `completed`.
7. Continue prior work with `openclaude_resume_session`.

## Operational Notes

- This MCP does not install OpenClaude.
- This MCP does not bypass OpenClaude permissions.
- If OpenClaude is missing or broken, consult <https://github.com/Gitlawb/openclaude>.
````

- [ ] **Step 5: Re-run targeted tests, then run the full suite and build**

Run: `npm test -- tests/mcpServer.test.ts`
Expected: PASS with `2 passed`

Run: `npm test`
Expected: PASS with all Vitest suites green

Run: `npm run build`
Expected: PASS with `dist/` emitted and no TypeScript errors

- [ ] **Step 6: Commit the server wiring and docs**

```bash
git add src/mcpServer.ts src/index.ts README.md docs/gemini-cli-setup.md tests/mcpServer.test.ts
git commit -m "feat: ship openclaude gemini mcp server"
```
