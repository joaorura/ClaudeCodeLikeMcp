# OpenClaude Gemini MCP

An MCP server for Gemini CLI that wraps OpenClaude safely, provides job/session management, and handles permission requests.

## Features
- **Sync & Async Execution**: Choose between quick synchronous runs or long-running asynchronous jobs.
- **Permission Bridging**: Surfaces OpenClaude permission prompts as MCP tools for caller control.
- **Session Continuity**: Resume conversations using OpenClaude's native transcript persistence.
- **Health Checks**: Built-in doctor report to verify OpenClaude installation.

## CLI Options
- `--set-engine <engine>`, `-e <engine>`: Set the active CLI engine. Supported values: `openclaude`, `claude`. This updates your configuration and can be used on its own or alongside running the server.

## Quick Start
1.  `npm install`
2.  `npm run build`
3.  Add to your Gemini CLI config (see [Setup Guide](./docs/gemini-cli-setup.md)).

## Development
- `npm test`: Run the full test suite (Vitest).
- `npm run dev`: Run the server in development mode.
- `npm run typecheck`: Run TypeScript compiler checks.

