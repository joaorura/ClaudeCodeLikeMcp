# Persist Session and Job Metadata Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement `src/stateStore.ts` to provide a persistent storage layer for jobs and sessions.

**Architecture:** A simple JSON-based file store using `node:fs/promises` for I/O and `env-paths` for data directory resolution.

**Tech Stack:** TypeScript, Node.js, Vitest.

---

### Task 1: Implement State Store

**Files:**
- Create: `src/stateStore.ts`
- Test: `tests/stateStore.test.ts`

- [ ] **Step 1: Create `src/stateStore.ts` with the provided implementation**

```ts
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

- [ ] **Step 2: Run tests to verify the implementation**

Run: `npm test tests/stateStore.test.ts`
Expected: Tests should pass.

- [ ] **Step 3: Commit changes**

```bash
git add src/stateStore.ts
git commit -m "feat: implement stateStore for session and job persistence"
```
