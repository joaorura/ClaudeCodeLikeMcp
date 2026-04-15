# ClaudeCodeLikeMcp Open Source Preparation Design

**Topic**: Repository Renaming and Open Source Community Preparation
**Date**: 2026-04-15

## Goal
Rename the current `openclaude-gemini-mcp` project to `ClaudeCodeLikeMcp` and prepare it fully for a public, community-maintained release. This includes adding standard community health files, tutorials, GitHub Actions for CI, and updating existing documentation to reflect the new identity.

## Scope & Constraints
- The project will be open-sourced under the MIT License.
- CI/CD will focus purely on validation (linting, type checking, and testing via Vitest) rather than automated npm deployment.
- The renaming applies to the `package.json`, `README.md`, and the Git repository context.

## Component Breakdown

### 1. Identity & Renaming
- Update `package.json`: Change the `name` field to `claudecodelikemcp`. Update the `bin` field if applicable.
- Update `README.md`: Replace all mentions of "OpenClaude Gemini MCP" with "ClaudeCodeLikeMcp".
- Ensure the description reflects the identity of an MCP server wrapping Claude CLI-like interfaces.

### 2. Community Health Files
To meet standard open-source best practices, the following files will be added to the project root:
- `LICENSE`: Standard MIT license.
- `CODE_OF_CONDUCT.md`: Contributor Covenant v2.1 to foster an inclusive community.
- `CONTRIBUTING.md`: Guidelines for reporting issues, setting up the local development environment, running tests, and submitting PRs.

### 3. GitHub Issue & PR Templates
These help standardise bug reports, feature requests, and code contributions:
- `.github/ISSUE_TEMPLATE/bug_report.md`: Template for reproducing and reporting bugs.
- `.github/ISSUE_TEMPLATE/feature_request.md`: Template for requesting new features.
- `.github/PULL_REQUEST_TEMPLATE.md`: Checklist for PR submissions (tests, documentation, backward compatibility).

### 4. Continuous Integration (GitHub Actions)
- `.github/workflows/ci.yml`: A workflow triggering on push to `main` and all pull requests.
  - Steps: Checkout code, Setup Node.js (v20+), Install dependencies (`npm ci`), Typecheck (`npm run typecheck`), Test (`npm test`).

### 5. Tutorials & Documentation
- Enhance the `README.md` to be more beginner-friendly.
- Create a `docs/tutorials/getting-started.md` to provide a step-by-step guide on how to integrate and use the MCP with different clients (Gemini CLI, Copilot CLI).
- Add clear instructions in the README linking to these tutorials.

## Testing Strategy
- The CI pipeline itself will be verified syntactically.
- The repository structure will be reviewed visually to ensure all `.github/` files are correctly placed.
- `npm run build`, `npm run typecheck`, and `npm test` will be executed locally before finalizing the pull requests/commits.

## Success Criteria
- The repository has all required community files (License, Code of Conduct, Contributing, Issue/PR templates).
- `package.json` and `README.md` use the `ClaudeCodeLikeMcp` naming consistently.
- GitHub Actions CI workflow exists and correctly defines the build/test steps.
- Tutorials are written and linked in the README.