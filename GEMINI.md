# ClaudeCodeLikeMcp

## Project Overview
**ClaudeCodeLikeMcp** is an MCP (Model Context Protocol) server designed to securely wrap and manage executions of OpenClaude (or the official Claude Code CLI). It acts as a bridge, enabling seamless integration of Claude capabilities into any MCP-compatible clients like Gemini CLI or Copilot CLI over standard I/O (`stdio`).

Key features include:
*   **Sync & Async Execution**: Provides tools to run short requests synchronously (`run_sync`) or long-running jobs asynchronously (`run_async`).
*   **Permission Bridging**: Translates interactive permission prompts (e.g., executing Bash commands) into MCP tool actions that the caller can approve or deny explicitly (`approve_action`, `deny_action`).
*   **Session Continuity**: Supports resuming prior conversations.
*   **Dual Engine Support**: Configurable to use either the open-source `openclaude` (default) or the official `claude` (Claude Code CLI).

## Tech Stack
*   **Environment**: Node.js
*   **Language**: TypeScript
*   **Testing**: Vitest
*   **Key Libraries**: `@modelcontextprotocol/sdk`, `env-paths`

## Directory Structure
*   `src/`: Main application source code, containing the core logic (`index.ts`), MCP server configuration (`mcpServer.ts`), tool definitions (`toolDefinitions.ts`), and handlers (`handlers.ts`).
*   `tests/`: Unit and integration test suite using Vitest.
*   `docs/`: Configuration and setup manuals (e.g., Gemini CLI setup, Copilot CLI setup).
*   `dist/`: Compiled JavaScript output.

## Building and Running

*   **Development Server:**
    ```bash
    npm run dev
    ```
    Runs the project in development mode using `tsx`.
*   **Build Project:**
    ```bash
    npm run build
    ```
    Compiles the TypeScript code into the `dist/` directory.
*   **Run Tests:**
    ```bash
    npm test
    ```
    Executes the full test suite with Vitest.
*   **Type Checking:**
    ```bash
    npm run typecheck
    ```
    Runs `tsc` to perform strict type checking without emitting files.
*   **Switching Engine (Claude Code vs OpenClaude):**
    ```bash
    node dist/index.js --set-engine claude
    node dist/index.js --set-engine openclaude
    ```

## Development Conventions
1.  **TypeScript Integrity**: This is a strict TypeScript project. Avoid bypassing the type system with assertions unless strictly necessary. Maintain structural integrity and type safety.
2.  **Testing Practices**: New features and bug fixes must include tests inside the `tests/` directory. Ensure `npm test` and `npm run typecheck` both pass before considering a task complete.
3.  **MCP Tooling**: When adding or modifying tools, ensure definitions in `src/toolDefinitions.ts` remain synchronized with their implementation in `src/handlers.ts`.
4.  **Operational Safety**: All interactions with the underlying CLI engines must respect the permission bridging flow, capturing and forwarding control requests (like filesystem modifications or shell execution) to the MCP client for explicit approval.
