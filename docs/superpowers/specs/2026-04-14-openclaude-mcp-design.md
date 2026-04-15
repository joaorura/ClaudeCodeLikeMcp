# OpenClaude MCP Design

**Date:** 2026-04-14

**Status:** Draft for review

**Goal:** Define an MCP server for Gemini CLI that wraps OpenClaude safely, preserves conversation continuity, handles long-running work without timeout, and exposes permission requests back to the calling CLI in a controllable way.

## 1. Problem Statement

The target integration is not a general-purpose OpenClaude plugin. It is a dedicated MCP wrapper intended to let Gemini CLI delegate work to OpenClaude in a predictable and automatable way.

The design must satisfy these constraints:

- Gemini CLI compatibility comes first.
- The MCP must avoid depending on experimental host behavior as its primary control path.
- Short requests should be simple and fast.
- Long-running requests must not rely on a single blocking synchronous tool call.
- OpenClaude permission prompts must be surfaced back to the caller instead of bypassed silently.
- The MCP must explain its control model clearly in onboarding so the caller can choose the correct tool for each situation.
- The MCP must not install OpenClaude. If OpenClaude is missing or invalid, it should instruct the user to consult the OpenClaude GitHub repository.

## 2. Repository Findings

The current OpenClaude repository already provides the primitives needed for this design:

- Headless mode via `-p` / `--print`
- Structured output via `--output-format text|json|stream-json`
- Streaming input via `--input-format stream-json`
- Session persistence and resume via `--session-id`, `--resume`, and transcript storage
- Permission request / response flow in stream-json mode via `control_request` and `control_response`
- A gRPC service, though it is not the preferred v1 backend for Gemini CLI compatibility

These findings support a wrapper architecture instead of patching OpenClaude directly.

## 3. Scope Of V1

V1 is the administrative/operational shape previously agreed for the MCP:

- prompt execution
- async jobs
- job status lookup
- job result retrieval
- job cancellation
- session resume support
- model listing
- provider inspection / selection support
- environment / health checks
- session listing
- onboarding guidance for correct tool selection

V1 does not include:

- automatic OpenClaude installation
- direct dependency on OpenClaude gRPC mode
- mandatory use of MCP experimental Tasks as the primary control surface
- bypass-permissions default behavior

## 4. Compatibility Strategy

Compatibility is optimized for Gemini CLI.

The MCP will treat plain MCP `tools/call` as the base contract and will not require the client to support experimental task semantics. Progress notifications may be emitted when the host supports them, but the server must continue to function correctly even if the client ignores them.

This leads to the following design rules:

- synchronous calls return one final response
- long-running work is represented by MCP server tools that return `job_id`
- progress notifications are best-effort only
- job polling is the reliable path
- permission prompts are exposed through explicit server-managed interaction state

## 5. Execution Model

The execution model is hybrid.

### 5.1 Short Synchronous Requests

Short requests use a fresh OpenClaude process launched in headless print mode.

Recommended invocation shape:

```text
openclaude -p --output-format json|text ...
```

Use cases:

- short analysis
- one-off lookup
- simple transformation
- read-only tasks expected to complete quickly

Advantages:

- low implementation complexity
- clean isolation
- straightforward failure handling

Tradeoff:

- process startup cost
- no warm in-memory state

### 5.2 Long-Running Requests

Long-running requests create a job and keep a dedicated OpenClaude child process alive for that job or active session.

Recommended invocation shape:

```text
openclaude -p --input-format stream-json --output-format stream-json --verbose ...
```

Use cases:

- coding tasks
- multi-step tool use
- tasks likely to trigger permission prompts
- any request likely to exceed host timeout limits

Advantages:

- supports ongoing interaction
- supports native OpenClaude permission control flow
- reduces timeout risk

Tradeoff:

- higher lifecycle complexity
- requires process registry and cleanup policy

### 5.3 Recovery

If an active child process dies unexpectedly, the MCP may reconstruct continuity by relaunching OpenClaude and resuming with the associated `session_id`.

This is recovery, not perfect continuity. It preserves serialized context, but not in-memory runtime state.

## 6. Identity Model

Two identifiers are required and serve different purposes.

### 6.1 `session_id`

`session_id` is the conversational identity.

It is used for:

- continuing a discussion
- reconstructing context after process loss
- session listing
- resume semantics

### 6.2 `job_id`

`job_id` is the operational identity.

It is used for:

- polling status
- retrieving final results
- canceling active work
- mapping runtime events to an active execution

Rule:

- one session can have multiple jobs over time
- one active long-running job owns one live OpenClaude child process

## 7. Permission Control Model

The MCP must run in controlled mode, not bypass mode.

The desired behavior is:

- OpenClaude decides a command requires approval
- OpenClaude emits a permission request in stream-json mode
- the MCP captures that request
- the MCP marks the job as `waiting_for_confirmation`
- the caller uses a dedicated approval tool to allow or deny
- the MCP converts that decision into the appropriate OpenClaude control response

This preserves OpenClaude’s own permission semantics instead of replacing them with a separate authorization engine.

### 7.1 Why This Matters

This approach avoids two failure modes:

- unsafe auto-approval
- breaking OpenClaude by simulating permission logic outside its intended control path

### 7.2 Required MCP-Level Tools

V1 must include an explicit confirmation loop. At minimum:

- `openclaude_approve_action`
- `openclaude_deny_action`
- a way to inspect pending action details from job status or a separate getter

The MCP must not assume that Gemini CLI can always act directly on raw MCP notifications. The safe fallback is explicit tools plus a stateful pending-action record.

## 8. Proposed MCP Tool Surface

The exact names may change during implementation, but the design requires these functional groups.

### 8.1 Execution Tools

- `openclaude_run_sync`
- `openclaude_run_async`
- `openclaude_resume_session`

### 8.2 Job Tools

- `openclaude_job_status`
- `openclaude_job_result`
- `openclaude_job_cancel`

### 8.3 Permission Tools

- `openclaude_pending_action`
- `openclaude_approve_action`
- `openclaude_deny_action`

### 8.4 Administrative Tools

- `openclaude_list_models`
- `openclaude_provider_info`
- `openclaude_set_provider`
- `openclaude_doctor`
- `openclaude_session_list`

### 8.5 Onboarding / Guidance Tools

- `openclaude_onboard`
- optionally `openclaude_capabilities`

## 9. Decision Logic For Sync vs Async

This is a critical part of the design and must be documented clearly in the onboarding output.

### 9.1 Default Heuristics

Use synchronous execution when:

- the task is expected to be short
- the task is mostly read-only
- no follow-up interaction is expected
- no permission approval is likely

Use asynchronous execution when:

- the task may run for a long time
- the task may edit files or execute commands
- the task may need approval mid-flight
- the caller needs polling, cancellation, or later result retrieval
- the caller wants to preserve a live execution context

### 9.2 Caller Guidance

The onboarding must tell the caller:

- use `run_sync` for quick answers
- use `run_async` for real work
- expect permissions only in async jobs or streaming-backed jobs
- when in doubt, prefer async for anything involving tools, edits, shell commands, or uncertainty about duration

## 10. Onboarding Requirements

The onboarding must be unusually explicit. This is a core requirement from the user, not optional documentation polish.

The MCP must explain:

- what OpenClaude is expected to already provide in the environment
- that the MCP does not install OpenClaude
- that if OpenClaude is missing, the user should consult the OpenClaude GitHub repository
- the difference between `session_id` and `job_id`
- when to choose sync vs async
- how permission approval works
- what happens if a process crashes and how resume works
- what administrative tools are safe to use anytime

### 10.1 Onboarding Output Content

The onboarding response should include concise decision rules, not just descriptive prose.

Required guidance shape:

1. `run_sync` for quick, low-risk, short requests
2. `run_async` for long or tool-using work
3. check job status when async work is running
4. inspect pending action details if the job requires confirmation
5. approve or deny explicitly
6. fetch final result when complete
7. use session resume when continuing a prior thread

### 10.2 Onboarding Tone

The onboarding must be operational and deterministic. It should read like a control manual, not marketing copy.

## 11. Failure Handling

The MCP must standardize these failure classes:

- `openclaude_not_found`
- `openclaude_not_healthy`
- `session_not_found`
- `job_not_found`
- `job_not_complete`
- `job_waiting_for_confirmation`
- `job_cancelled`
- `openclaude_process_exited`
- `resume_failed`
- `permission_response_invalid`

For installation/configuration failures, the message should direct the user to the OpenClaude GitHub repository instead of attempting automated remediation.

## 12. State Management

The MCP server needs a lightweight internal registry.

### 12.1 In-Memory State

- active jobs
- active session to process mapping
- pending permission requests
- process handles
- incremental streamed output buffers

### 12.2 Durable State

The MCP should rely on OpenClaude transcript/session persistence for conversation durability rather than duplicating all transcript data itself.

The MCP may persist a thin metadata layer for:

- job-to-session mapping
- last known process state
- pending action references

## 13. Why Not Use OpenClaude MCP Serve Directly

OpenClaude’s native `mcp serve` is not the right primary backend for this integration because it exposes internal tools, not a session/job-oriented control API for another CLI orchestrator.

The requirement here is not “make OpenClaude tools available”. The requirement is “let another CLI delegate work to OpenClaude and control execution safely”. That requires a wrapper API with job/session semantics.

## 14. Why Not Use Protocol Tasks As The Primary Surface

The MCP Tasks utility is promising but still marked experimental in the current specification lineage. For Gemini CLI compatibility, the server should not require host support for Tasks in order to function correctly.

The safer v1 design is:

- implement explicit job tools
- optionally add progress notifications
- optionally add future Tasks support as an enhancement layer

## 15. Security Posture

The server must default to controlled execution.

Security principles:

- never default to bypass permissions
- never silently auto-confirm dangerous actions
- preserve the upstream OpenClaude approval model
- keep auditability by storing pending action state and approval outcome
- keep installation/configuration advice separate from execution control

## 16. Recommended V1 Architecture

The recommended v1 architecture is:

- MCP stdio server written for Gemini CLI compatibility
- sync tools backed by fresh OpenClaude print-mode processes
- async tools backed by persistent stream-json child processes
- session continuity backed by OpenClaude transcript persistence and `--resume`
- permission loop backed by captured `control_request` plus explicit MCP approval tools
- onboarding tool that teaches the caller which execution path to choose

## 17. Implementation Readiness

This design is ready to be turned into an implementation plan.

The next stage should define:

- concrete MCP tool schemas
- exact child process manager responsibilities
- state machine for job lifecycle
- permission interaction schema
- onboarding text contract
- tests for sync, async, permission, cancel, crash recovery, and resume
