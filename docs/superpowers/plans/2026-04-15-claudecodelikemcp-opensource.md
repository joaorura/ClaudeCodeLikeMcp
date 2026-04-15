# ClaudeCodeLikeMcp Open Source Preparation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the repository to `ClaudeCodeLikeMcp` and prepare it for a public, open-source release with community health files, templates, tutorials, and CI.

**Architecture:** Modifying static documentation (`README.md`, `package.json`) and scaffolding standard community files (e.g. `LICENSE`, `.github/` folder structure) without altering the internal application logic.

**Tech Stack:** Markdown, JSON, GitHub Actions (YAML)

---

### Task 1: Identity & Renaming

**Files:**
- Modify: `package.json`
- Modify: `README.md`

- [ ] **Step 1: Update package.json name**

Modify the `name` field in `package.json` to `"claudecodelikemcp"` and the `bin` field key to `"claudecodelikemcp"`.

```json
  "name": "claudecodelikemcp",
  "bin": {
    "claudecodelikemcp": "./dist/index.js"
  },
```

- [ ] **Step 2: Update README.md title and descriptions**

Replace "OpenClaude Gemini MCP" with "ClaudeCodeLikeMcp" in `README.md`.

```markdown
# ClaudeCodeLikeMcp

An MCP (Model Context Protocol) server that wraps OpenClaude (or the official Claude Code CLI) safely, providing job/session management and handling permission requests over standard I/O (stdio). 
```

- [ ] **Step 3: Commit Identity Changes**

```bash
git add package.json README.md
git commit -m "chore: rename project to ClaudeCodeLikeMcp"
```

### Task 2: Community Health Files

**Files:**
- Create: `LICENSE`
- Create: `CODE_OF_CONDUCT.md`
- Create: `CONTRIBUTING.md`

- [ ] **Step 1: Create LICENSE (MIT)**

Create `LICENSE` in the root directory.

```text
MIT License

Copyright (c) 2026 ClaudeCodeLikeMcp Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

- [ ] **Step 2: Create CODE_OF_CONDUCT.md**

Create `CODE_OF_CONDUCT.md` in the root directory.

```markdown
# Contributor Covenant Code of Conduct

## Our Pledge

We as members, contributors, and leaders pledge to make participation in our
community a harassment-free experience for everyone, regardless of age, body
size, visible or invisible disability, ethnicity, sex characteristics, gender
identity and expression, level of experience, education, socio-economic status,
nationality, personal appearance, race, religion, or sexual identity
and orientation.

We pledge to act and interact in ways that contribute to an open, welcoming,
diverse, inclusive, and healthy community.

## Our Standards

Examples of behavior that contributes to a positive environment for our
community include:

* Demonstrating empathy and kindness toward other people
* Being respectful of differing opinions, viewpoints, and experiences
* Giving and gracefully accepting constructive feedback
* Accepting responsibility and apologizing to those affected by our mistakes,
  and learning from the experience
* Focusing on what is best not just for us as individuals, but for the
  overall community

## Enforcement Responsibilities

Community leaders are responsible for clarifying and enforcing our standards of
acceptable behavior and will take appropriate and fair corrective action in
response to any behavior that they deem inappropriate, threatening, offensive,
or harmful.

## Scope

This Code of Conduct applies within all community spaces, and also applies when
an individual is officially representing the community in public spaces.
```

- [ ] **Step 3: Create CONTRIBUTING.md**

Create `CONTRIBUTING.md` in the root directory.

```markdown
# Contributing to ClaudeCodeLikeMcp

First off, thanks for taking the time to contribute!

## Getting Started

1. Fork the repository and clone it locally.
2. Install dependencies: `npm install`
3. Build the project: `npm run build`

## Development Workflow

- Run tests locally before submitting a PR: `npm test`
- Ensure type safety: `npm run typecheck`
- Format and lint your code according to existing project standards.

## Pull Request Process

1. Create a new branch for your feature or bugfix.
2. Ensure any new functionality includes relevant tests.
3. Update the `README.md` or `docs/` if your changes affect the usage or API.
4. Submit your PR and ensure all GitHub Actions checks pass.
```

- [ ] **Step 4: Commit Community Health Files**

```bash
git add LICENSE CODE_OF_CONDUCT.md CONTRIBUTING.md
git commit -m "docs: add community health files"
```

### Task 3: GitHub Issue & PR Templates

**Files:**
- Create: `.github/ISSUE_TEMPLATE/bug_report.md`
- Create: `.github/ISSUE_TEMPLATE/feature_request.md`
- Create: `.github/PULL_REQUEST_TEMPLATE.md`

- [ ] **Step 1: Create Bug Report Template**

Create `.github/ISSUE_TEMPLATE/bug_report.md`.

```markdown
---
name: Bug report
about: Create a report to help us improve
title: ''
labels: bug
assignees: ''
---

**Describe the bug**
A clear and concise description of what the bug is.

**To Reproduce**
Steps to reproduce the behavior:
1. Run '...'
2. See error

**Expected behavior**
A clear and concise description of what you expected to happen.

**Environment (please complete the following information):**
 - OS: [e.g. Windows, macOS, Linux]
 - Node.js version: [e.g. v20.x]
 - Client: [e.g. Gemini CLI, Copilot CLI]
```

- [ ] **Step 2: Create Feature Request Template**

Create `.github/ISSUE_TEMPLATE/feature_request.md`.

```markdown
---
name: Feature request
about: Suggest an idea for this project
title: ''
labels: enhancement
assignees: ''
---

**Is your feature request related to a problem? Please describe.**
A clear and concise description of what the problem is. Ex. I'm always frustrated when [...]

**Describe the solution you'd like**
A clear and concise description of what you want to happen.

**Describe alternatives you've considered**
A clear and concise description of any alternative solutions or features you've considered.
```

- [ ] **Step 3: Create Pull Request Template**

Create `.github/PULL_REQUEST_TEMPLATE.md`.

```markdown
## Description
Provide a brief description of the changes in this PR.

## Related Issues
Fixes # (issue number)

## Checklist
- [ ] I have read the `CONTRIBUTING.md` guidelines.
- [ ] I have added tests that prove my fix is effective or that my feature works.
- [ ] I have verified that all tests pass (`npm test`).
- [ ] I have run type checks (`npm run typecheck`).
- [ ] I have updated the documentation accordingly.
```

- [ ] **Step 4: Commit Templates**

```bash
git add .github/
git commit -m "chore: add GitHub issue and PR templates"
```

### Task 4: Continuous Integration (GitHub Actions)

**Files:**
- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: Create CI Workflow**

Create `.github/workflows/ci.yml`.

```yaml
name: CI

on:
  push:
    branches: [ "main" ]
  pull_request:
    branches: [ "main" ]

jobs:
  build-and-test:
    runs-on: ubuntu-latest

    strategy:
      matrix:
        node-version: [20.x, 22.x]

    steps:
    - uses: actions/checkout@v4
    
    - name: Use Node.js ${{ matrix.node-version }}
      uses: actions/setup-node@v4
      with:
        node-version: ${{ matrix.node-version }}
        cache: 'npm'
        
    - name: Install dependencies
      run: npm ci
      
    - name: Typecheck
      run: npm run typecheck
      
    - name: Run tests
      run: npm test
```

- [ ] **Step 2: Commit CI Workflow**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: add github actions validation workflow"
```

### Task 5: Tutorials & Docs

**Files:**
- Create: `docs/tutorials/getting-started.md`
- Modify: `README.md`

- [ ] **Step 1: Create Getting Started Tutorial**

Create `docs/tutorials/getting-started.md`.

```markdown
# Getting Started with ClaudeCodeLikeMcp

Welcome! This tutorial will help you set up the `ClaudeCodeLikeMcp` server with your favorite CLI clients.

## Prerequisites
- Node.js v20 or higher installed.
- An MCP-compatible client like Gemini CLI or Copilot CLI.

## Installation

Clone the repository and install the dependencies:
```bash
git clone https://github.com/your-username/ClaudeCodeLikeMcp.git
cd ClaudeCodeLikeMcp
npm install
npm run build
```

## Running the Server
The server communicates via standard input/output (`stdio`). You shouldn't run it manually; instead, configure your client to invoke it.

Example configuration for Gemini CLI (in `mcp.json`):
```json
{
  "mcpServers": {
    "ClaudeCodeLikeMcp": {
      "command": "node",
      "args": ["/path/to/ClaudeCodeLikeMcp/dist/index.js"]
    }
  }
}
```

Check our client-specific setup guides in the `docs/` folder for more detailed instructions!
```

- [ ] **Step 2: Link Tutorial in README**

Add a link to the tutorial in `README.md` under "Quick Start". Modify the "Setup Guides" section to include the new tutorial.

```markdown
### Setup Guides
- [Getting Started Tutorial](./docs/tutorials/getting-started.md)
- [Gemini CLI Setup Guide](./docs/gemini-cli-setup.md)
- [Copilot CLI Setup Guide](./docs/copilot-cli-setup.md)
```

- [ ] **Step 3: Commit Tutorial**

```bash
git add docs/tutorials/getting-started.md README.md
git commit -m "docs: add getting started tutorial"
```
