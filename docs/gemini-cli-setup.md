# Gemini CLI Setup Guide

This guide explains how to configure Gemini CLI to use the OpenClaude MCP server.

## 1. Prerequisites

1.  **Node.js 20+** installed on your system.
2.  **OpenClaude** installed and available in your PATH.
    - If missing, consult the [OpenClaude GitHub repository](https://github.com/Gitlawb/openclaude).
3.  **Gemini CLI** installed.

## 2. Configuration

Add the OpenClaude Gemini MCP to your Gemini CLI configuration (usually `gemini.json` or through the CLI interface).

```json
{
  "mcpServers": {
    "openclaude": {
      "command": "node",
      "args": ["path/to/openclaude-gemini-mcp/dist/index.js"]
    }
  }
}
```

## 3. Tool Choice Guidance

The MCP provides two ways to run OpenClaude requests:

### `openclaude_run_sync` (Short Tasks)
Use this for quick answers, simple analysis, or classification tasks. It spawns a fresh OpenClaude process and waits for it to finish.

### `openclaude_run_async` (Long Tasks / Coding)
Use this for real work, including coding tasks that might take time or require permission approvals. It returns a `job_id` that you can poll using `openclaude_job_status`.

## 4. Permission Approval

When running in async mode, OpenClaude might request permission for dangerous actions (like editing files or running shell commands).

1.  Monitor `openclaude_job_status`.
2.  If the status is `waiting_for_confirmation`, use `openclaude_pending_action` to see the request.
3.  Use `openclaude_approve_action` or `openclaude_deny_action` to provide your decision.

## 5. Session Continuity

Use `openclaude_resume_session` to continue a prior conversation. This leverages OpenClaude's native session persistence.

