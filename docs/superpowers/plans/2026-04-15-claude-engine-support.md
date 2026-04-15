# Claude Code CLI Engine Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adapt the existing MCP server to support both OpenClaude and the original Claude Code CLI, configurable via a user parameter, with robust simulated tests.

**Architecture:** We will introduce a `cliEngine` parameter (`"openclaude" | "claude"`) in the `ServerConfig`. The CLI command resolution, argument building, stream parsing, and permission response formatting will branch based on this engine setting. To ensure real-world robustness, we will create a `mock-cli.js` script that perfectly simulates the standard I/O streams of both CLIs, enabling true integration tests for the `jobManager`.

**Tech Stack:** Node.js, Vitest, Child Processes (simulated CLI).

---

### Task 1: Update Configuration and Types

**Files:**
- Modify: `src/types.ts`
- Modify: `src/configStore.ts`

- [ ] **Step 1: Add engine types to `src/types.ts`**

```ts
export type CliEngine = "openclaude" | "claude";

export interface ServerConfig {
  openclaudeCommand: string;
  claudeCommand: string;
  cliEngine: CliEngine;
  defaultProvider?: string;
  defaultModel?: string;
  modelPresets: Record<string, ModelPreset>;
}
```

- [ ] **Step 2: Update default config in `src/configStore.ts`**

Modify `defaultConfig` to include the new fields:

```ts
export const defaultConfig: ServerConfig = {
  openclaudeCommand: "openclaude",
  claudeCommand: "claude",
  cliEngine: "openclaude",
  modelPresets: {
    // ... keep existing
  }
};
```

- [ ] **Step 3: Update `src/openclaude/resolveCommand.ts` to resolve based on engine**

```ts
import type { ServerConfig, CliEngine } from "../types.js";

export function resolveCommand(
  config: ServerConfig,
  env: NodeJS.ProcessEnv = process.env
): { command: string; engine: CliEngine } {
  const engine = (env.CLI_ENGINE as CliEngine) || config.cliEngine || "openclaude";
  
  if (engine === "claude") {
    return {
      command: env.CLAUDE_COMMAND || config.claudeCommand || "claude",
      engine
    };
  }
  
  return {
    command: env.OPENCLAUDE_COMMAND || config.openclaudeCommand || "openclaude",
    engine
  };
}
```

### Task 2: Adapt Argument Building and Responses

**Files:**
- Modify: `src/openclaude/buildArgs.ts`

- [ ] **Step 1: Update input interfaces**

Add `engine` to both `SyncArgsInput` and `AsyncArgsInput`:

```ts
import type { CliEngine } from "../types.js";

export interface SyncArgsInput {
  prompt: string;
  engine: CliEngine;
  sessionId?: string;
  resume?: string;
  provider?: string;
  model?: string;
}

export interface AsyncArgsInput extends SyncArgsInput {
  permissionMode?: "default" | "acceptEdits" | "bypassPermissions";
}
```

- [ ] **Step 2: Adapt `buildSyncArgs` and `buildAsyncArgs`**

```ts
export function buildSyncArgs(input: SyncArgsInput): string[] {
  const args = ["-p", input.prompt, "--output-format", "json"];
  if (input.sessionId) args.push("--session-id", input.sessionId);
  if (input.resume) args.push("--resume", input.resume);
  
  // Claude Code CLI might not support provider flags natively
  if (input.engine === "openclaude" && input.provider) {
    args.push("--provider", input.provider);
  }
  if (input.model) args.push("--model", input.model);

  return args;
}

export function buildAsyncArgs(input: AsyncArgsInput): string[] {
  const args = ["-p", "--output-format", "stream-json", "--verbose"];
  
  // OpenClaude uses --input-format stream-json, Claude might support it but it's safer to ensure compatibility.
  if (input.engine === "openclaude") {
    args.push("--input-format", "stream-json");
  }

  if (input.sessionId) args.push("--session-id", input.sessionId);
  if (input.resume) args.push("--resume", input.resume);
  if (input.engine === "openclaude" && input.provider) {
    args.push("--provider", input.provider);
  }
  if (input.model) args.push("--model", input.model);
  
  if (input.permissionMode) {
    // Claude uses --dangerously-skip-permissions or similar if needed, or handles via stdin
    args.push("--permission-mode", input.permissionMode);
  }

  return args;
}
```

- [ ] **Step 3: Adapt permission responses**

```ts
export function createPermissionResponseLine(
  engine: CliEngine,
  requestId: string,
  toolUseId: string,
  decision: "allow" | "deny",
  message = "Denied by MCP caller"
): string {
  if (engine === "claude") {
    return `${JSON.stringify({
      type: "permission_response",
      request_id: requestId,
      approved: decision === "allow"
    })}\n`;
  }

  // OpenClaude format
  const payload = decision === "allow"
    ? { behavior: "allow", updatedInput: {}, toolUseID: toolUseId }
    : { behavior: "deny", message, interrupt: false, toolUseID: toolUseId };

  return `${JSON.stringify({
    type: "control_response",
    subtype: "success",
    request_id: requestId,
    payload
  })}\n`;
}
```

### Task 3: Adapt Stream Parser for Both Engines

**Files:**
- Modify: `src/openclaude/streamParser.ts`

- [ ] **Step 1: Update parser to handle both formats**

```ts
import type { OpenClaudeStreamEvent, CliEngine } from "../types.js";

export function createOpenClaudeStreamParser(
  engine: CliEngine,
  onEvent: (event: OpenClaudeStreamEvent) => void
) {
  let buffer = "";

  function handleLine(line: string): void {
    if (!line.trim()) return;

    try {
      const raw = JSON.parse(line);

      // Session Tracking
      if (engine === "openclaude" && raw.type === "system" && raw.subtype === "session_state_changed" && raw.session_id) {
        onEvent({ kind: "session", sessionId: raw.session_id });
        return;
      }
      if (engine === "claude" && raw.type === "init" && raw.session_id) {
        onEvent({ kind: "session", sessionId: raw.session_id });
        return;
      }

      // Permission Requests
      if (engine === "openclaude" && raw.type === "control_request" && raw.subtype === "can_use_tool") {
        onEvent({
          kind: "permission",
          requestId: raw.request_id,
          toolUseId: raw.tool_use_id,
          toolName: raw.tool_name,
          summary: raw.tool_input?.command ?? raw.tool_name,
          raw
        });
        return;
      }
      if (engine === "claude" && raw.type === "permission_request") {
        onEvent({
          kind: "permission",
          requestId: raw.request_id,
          toolUseId: raw.request_id, // Claude might not have a separate tool_use_id
          toolName: raw.tool,
          summary: raw.parameters?.command ?? raw.tool,
          raw
        });
        return;
      }

      // Preview / Text
      if (raw.type === "assistant" && typeof raw.text === "string") {
        onEvent({ kind: "preview", text: raw.text });
        return;
      }
      if (engine === "claude" && raw.type === "message" && raw.content?.[0]?.text) {
        onEvent({ kind: "preview", text: raw.content[0].text });
        return;
      }

      // Results
      if (raw.type === "result") {
        onEvent({
          kind: "result",
          sessionId: raw.session_id,
          resultText: raw.result ?? raw.text ?? "",
          raw
        });
        return;
      }

      // Errors
      if (raw.type === "error") {
        onEvent({ kind: "error", message: raw.message ?? "Unknown stream error", raw });
      }
    } catch (e) {
      onEvent({
        kind: "error",
        message: `Failed to parse stream line: ${e instanceof Error ? e.message : String(e)}`,
        raw: line
      });
    }
  }

  return {
    push(chunk: string): void {
      buffer += chunk;
      while (true) {
        const nextBreak = buffer.indexOf("\n");
        if (nextBreak === -1) break;
        const line = buffer.slice(0, nextBreak);
        buffer = buffer.slice(nextBreak + 1);
        handleLine(line);
      }
    },
    flush(): void {
      if (buffer.trim()) handleLine(buffer);
      buffer = "";
    }
  };
}
```

### Task 4: Expose Engine Parameter via CLI Command

**Files:**
- Modify: `src/index.ts`
- Modify: `README.md`

- [ ] **Step 1: Update `src/index.ts` to parse CLI arguments**

Add simple argument parsing to allow setting the engine before starting the server:

```ts
// In src/index.ts before creating stores:
const args = process.argv.slice(2);
let forceEngine: "openclaude" | "claude" | undefined;

if (args.includes("--set-engine") || args.includes("-e")) {
  const index = args.findIndex(a => a === "--set-engine" || a === "-e");
  const value = args[index + 1];
  if (value === "claude" || value === "openclaude") {
    forceEngine = value;
  }
}

async function main() {
  const configStore = createConfigStore();
  
  if (forceEngine) {
    const config = await configStore.load();
    await configStore.save({ ...config, cliEngine: forceEngine });
    console.error(`Engine set to: ${forceEngine}`);
    // If it was just setting the engine, exit (optional) or continue to run MCP
    if (args.length === 2) process.exit(0);
  }
// ...
```

- [ ] **Step 2: Update `README.md` documentation**

Explain how users can switch the engine:

```md
### Switching the CLI Engine

You can switch the underlying execution engine between `openclaude` and the original `claude` (Claude Code CLI) by running:

```bash
node dist/index.js --set-engine claude
```
```

### Task 5: Create Robust Simulated Tests

**Files:**
- Create: `tests/mock-cli.js`
- Create: `tests/integration.test.ts`

- [ ] **Step 1: Create `tests/mock-cli.js`**

```javascript
#!/usr/bin/env node
// tests/mock-cli.js
const fs = require('fs');

const mode = process.argv.includes('--output-format') && process.argv.includes('json') ? 'json' : 'stream';
const isClaude = process.argv.includes('claude-mock-flag'); // Hacky way to tell it to act like Claude

if (mode === 'json') {
  console.log(JSON.stringify({ session_id: 'mock-session', result: 'success' }));
  process.exit(0);
}

// Stream mode
if (isClaude) {
  console.log(JSON.stringify({ type: 'init', session_id: 'mock-session' }));
  console.log(JSON.stringify({ type: 'permission_request', request_id: 'req-1', tool: 'Bash', parameters: { command: 'ls' } }));
} else {
  console.log(JSON.stringify({ type: 'system', subtype: 'session_state_changed', session_id: 'mock-session' }));
  console.log(JSON.stringify({ type: 'control_request', subtype: 'can_use_tool', request_id: 'req-1', tool_name: 'Bash' }));
}

// Read stdin to approve
process.stdin.on('data', (data) => {
  const line = data.toString().trim();
  if (line.includes('allow') || line.includes('true')) {
    console.log(JSON.stringify({ type: 'result', session_id: 'mock-session', result: 'approved and done' }));
    process.exit(0);
  }
});
```

- [ ] **Step 2: Create `tests/integration.test.ts`**

Write a test that sets the engine to `claude`, runs `jobManager.startAsyncJob` using the `mock-cli.js`, approves the action, and expects completion. Then do the same for `openclaude`.

- [ ] **Step 3: Run `npm test` to verify**

Ensure all tests pass and `jobManager` handles both streams robustly.
