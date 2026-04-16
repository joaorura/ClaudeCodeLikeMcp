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
  { name: "openclaude_debug_env", description: "Debug tool to check server environment variables.", inputSchema: { type: "object", additionalProperties: false } },
  { name: "openclaude_session_list", description: "List known sessions from the MCP metadata store.", inputSchema: { type: "object", additionalProperties: false } }
];
