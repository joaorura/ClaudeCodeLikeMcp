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
