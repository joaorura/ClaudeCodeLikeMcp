# Gemini CLI Setup Guide

This guide explains how to configure Gemini CLI to use the OpenClaude MCP server over `stdio`.

## 1. Prerequisites

1.  **Node.js 20+** installed on your system.
2.  **OpenClaude** or **Claude Code CLI** installed and available in your PATH.
    - If using OpenClaude, consult the [OpenClaude GitHub repository](https://github.com/Gitlawb/openclaude).
3.  **Gemini CLI** installed.
4.  This MCP server built locally (`npm install` && `npm run build`).

## 2. Selecting the Engine

By default, the MCP server is configured to wrap `openclaude`. If you want to use the official Anthropic `claude` CLI, set the engine explicitly before using the MCP:

```bash
node /path/to/openclaude-gemini-mcp/dist/index.js --set-engine claude
```
*(This saves the preference to the server's internal config).*

## 3. Configuration

Add the OpenClaude MCP to your Gemini CLI configuration (usually `gemini.json` or through the CLI interface). Since Gemini CLI communicates with MCPs via `stdio` by default, the configuration is straightforward:

```json
{
  "mcpServers": {
    "openclaude": {
      "command": "node",
      "args": ["/absolute/path/to/openclaude-gemini-mcp/dist/index.js"]
    }
  }
}
```

*Note: Ensure you provide the absolute path to the compiled `dist/index.js` file.*

## 4. Tool Choice Guidance

The MCP provides two ways to run OpenClaude requests:

### `openclaude_run_sync` (Short Tasks)
Use this for quick answers, simple analysis, or classification tasks. It spawns a fresh OpenClaude process and waits for it to finish.

### `openclaude_run_async` (Long Tasks / Coding)
Use this for real work, including coding tasks that might take time or require permission approvals. It returns a `job_id` that you can poll using `openclaude_job_status`.

## 5. Permission Approval

When running in async mode, OpenClaude might request permission for dangerous actions (like editing files or running shell commands).

1.  Monitor `openclaude_job_status`.
2.  If the status is `waiting_for_confirmation`, use `openclaude_pending_action` to see the request.
3.  Use `openclaude_approve_action` or `openclaude_deny_action` to provide your decision.

## 6. Session Continuity

Use `openclaude_resume_session` to continue a prior conversation. This leverages OpenClaude's native session persistence.

