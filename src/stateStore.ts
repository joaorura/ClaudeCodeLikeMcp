import { randomUUID } from "node:crypto";
import { readFile, writeFile, rename } from "node:fs/promises";
import { ensureAppDirectories, getStateFilePath } from "./paths.js";
import type { JobRecord, PersistedState, SessionRecord } from "./types.js";

const defaultState: PersistedState = {
  jobs: {},
  sessions: {}
};

export function createStateStore(filePath = getStateFilePath()) {
  let writeLock = Promise.resolve();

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
    // Basic async lock to prevent concurrent renames on Windows
    const release = writeLock;
    let resolveLock: () => void;
    writeLock = new Promise((resolve) => {
      resolveLock = resolve;
    });

    try {
      await release;
      await ensureAppDirectories(filePath);
      const tempPath = `${filePath}.${randomUUID()}.tmp`;
      await writeFile(tempPath, JSON.stringify(state, null, 2), "utf8");
      await rename(tempPath, filePath);
    } finally {
      resolveLock!();
    }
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
