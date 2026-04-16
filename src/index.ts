#!/usr/bin/env node
import { createConfigStore } from "./configStore.js";
import { createStateStore } from "./stateStore.js";
import { createJobManager } from "./jobManager.js";
import { createHandlers } from "./handlers.js";
import { runOpenClaudeSync } from "./openclaude/runSync.js";
import { createDoctorReport } from "./openclaude/checkHealth.js";
import { createMcpServer } from "./mcpServer.js";

async function main() {
  const args = process.argv.slice(2);
  const engineIndex = args.findIndex((arg) => arg === "--set-engine" || arg === "-e");
  
  if (engineIndex !== -1 && args[engineIndex + 1]) {
    const engine = args[engineIndex + 1];
    if (engine !== "claude" && engine !== "openclaude") {
      console.error(`Invalid engine: ${engine}. Must be "claude" or "openclaude"`);
      process.exit(1);
    }
    
    const configStore = createConfigStore();
    const config = await configStore.load();
    await configStore.save({ ...config, cliEngine: engine as any });
    console.log(`Successfully set CLI engine to: ${engine}`);
    
    if (args.length === 2) {
      process.exit(0);
    }
  }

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
  // Job cleanup is disabled by default to avoid PID-tracking issues on Windows with shell:true
  // await jobManager.cleanupOrphanedJobs();
  await server.run();
}

main().catch((error) => {
  console.error("Fatal error starting OpenClaude Gemini MCP server:");
  console.error(error);
  process.exit(1);
});

