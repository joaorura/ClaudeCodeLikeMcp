#!/usr/bin/env node
import { createConfigStore } from "./configStore.js";
import { createStateStore } from "./stateStore.js";
import { createJobManager } from "./jobManager.js";
import { createHandlers } from "./handlers.js";
import { runOpenClaudeSync } from "./openclaude/runSync.js";
import { createDoctorReport } from "./openclaude/checkHealth.js";
import { createMcpServer } from "./mcpServer.js";

async function main() {
  const configStore = createConfigStore();
  const stateStore = createStateStore();
  const doctor = () => createDoctorReport(configStore.load() as any);

  const jobManager = createJobManager({
    config: await configStore.load(),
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

  const server = createMcpServer(handlers);
  await jobManager.cleanupOrphanedJobs();
  await server.run();
}

main().catch((error) => {
  console.error("Fatal error starting OpenClaude Gemini MCP server:");
  console.error(error);
  process.exit(1);
});

