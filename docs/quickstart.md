# SpecLoom Quickstart Guide

Follow this guide to initialize SpecLoom, validate specifications, connect an AI agent via MCP, or adopt SpecLoom incrementally on an existing codebase.

## 1. Prerequisites

Ensure Node.js `>=20.0.0` is installed:

```bash
node -v
```

You can run SpecLoom without installing via `npx specloom`, or install it locally (`npm install -D specloom`) or globally (`npm install -g specloom`).

---

## 2. Greenfield Walkthrough

### Step 1: Initialize the Workspace

Run `init` inside your project root:

```bash
npx specloom init
```

This creates:
* `.specloom/01_operational_capabilities/` through `05_functional_chains/`, plus starter `.specloom/overview.md`
* `schemas/*.schema.json` (JSON Schema Draft 2020-12 definitions)
* `.agents/skills/specloom_*/SKILL.md` (portable phase and orchestrator agent instructions)
* Root `AGENTS.md` (bounded SpecLoom workflow block)
* `.github/agents/specloom.agent.md` (VS Code / GitHub Copilot custom agent definition)

### Step 2: Author Phase 1 (`oc_001`) and Check It

Fill in `.specloom/overview.md` (project name, tagline, and 2–3 sentence summary), then create `.specloom/01_operational_capabilities/oc_001_user_onboarding.md` following `.agents/skills/specloom_operational_capabilities/SKILL.md`:

```markdown
---
id: oc_001
type: operational_capability
title: Onboard New Workspace Members Safely
status: draft
agreed_hash: null
operational_actors:
  - team_admin
  - new_member
operational_activities:
  - invite_member
  - accept_invitation
---

## Mission & Context
Team admins need a controlled way to grant new members workspace access.

## Operational Outcome
New members join the workspace with verified access in one step.

## Operational Scenarios
1. Team admin sends an invitation to a new member.
2. New member accepts the invitation and accesses the workspace.

## Mission Acceptance Checks
- [ ] A team admin can invite a member by role.
- [ ] The invited member gains access after accepting.
- [ ] Expired invitations reject safely.

## Operational Constraints & Risks
- Unverified invitations create unauthorized access risks.
```

Validate your workspace:

```bash
npx specloom check
```

Example output:

```text
SpecLoom Check: PASS (1 artifacts)
  Errors: 0
  Draft (un-handshaked): 1
  Drift (modified): 0
  Coverage gaps (advisory): 1

Advisory Coverage Gaps:
  - [uncovered_operational_capability] oc_001 has no realizing system_capability yet
```

### Step 3: Handshake Agreed Phases

After reviewing and refining Phase 1 with stakeholders, lock the baseline (preview first with `--dry-run` if desired):

```bash
npx specloom handshake --phase oc --dry-run
npx specloom handshake --phase 01_operational_capabilities
```

Repeat the same Propose → Check → Handshake loop through System Capabilities (`02_system_capabilities`), Logical Architecture (`03_logical_architecture`), Physical Architecture (`04_physical_architecture`), and Functional Chains (`05_functional_chains`).

### Step 4: Build, Slice, Check Impact & Export

Check topological build waves and copy-ready **"Ready to Build in Parallel"** commands:

```bash
npx specloom status --progress
```

During implementation, pull only the relevant slice for an agent or worker (includes reported `~N tokens` size):

```bash
npx specloom context fchain_001 --format md
```

Check reverse code-to-spec blast radius on your git working tree changes before merging (add `--format md` for PR-ready Markdown comments):

```bash
npx specloom impact --changed --format md
```

Before CI merge or stakeholder review, run strict validation (optionally passing a standard JUnit XML report from Vitest, pytest, Go, Rust, etc. — zero Java/JVM needed), advisory lint checks, and export your overview:

```bash
npx specloom check --strict --junit .tmp/junit.xml
npx specloom check --lint
npx specloom export --format html
```

`export --format html` generates a single standalone offline HTML file (`docs/specloom_overview.html`) with interactive Traceability, C4 Architecture & `Trace flow`, Delivery, Decisions, and How It Works tabs. Pass `--junit <path>` to `status` or `export` to include live test pass/fail counts, or `--format md` for a Markdown report (`docs/specloom_report.md`).

> **IDE slash commands:** Pass `--harness claude|cursor|copilot|all` to `init` or `upgrade` (or keep existing `.claude/` / `.cursor/` folders) to add thin `/specloom-draft`, `/specloom-slice`, and `/specloom-impact` wrappers.
>
> **Automated GitHub PR comments:** Copy [`.github/workflows/pr-impact.yml`](../.github/workflows/pr-impact.yml) to post one updated PR comment showing reverse impact (`specloom impact --changed "origin/$BASE_REF" --format md --junit .tmp/junit.xml`) and enforce `specloom check --strict --junit .tmp/junit.xml` on every pull request.

---

## 3. Brownfield Walkthrough (Existing Codebase)

You do not need to document an entire legacy repository upfront. Target only the active module you plan to change:

```bash
npx specloom onboard src/billing tests/billing.test.ts --name billing
```

This scans only `src/billing` and `tests/billing.test.ts`, automatically detects `runtime_stack` from project manifests (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, etc.) and infers `component_role` (`storage`, `interface`, or `controller`) from path conventions, and generates a linked 5-phase draft slice (`oc_001` through `fchain_001`) pre-populated with your discovered `code_paths` and `test_paths` without editing any source code.

Refine the generated Markdown files, check validity (`npx specloom check`), and handshake (`npx specloom handshake --all`) before making code changes.

---

## 4. Connect an AI Agent via MCP

> **Tip:** `AGENTS.md`, `.agents/skills/specloom_*/SKILL.md`, and `.github/agents/specloom.agent.md` already enable native discovery across IDEs (VS Code / GitHub Copilot, Cursor, Codex, Antigravity) without MCP. Adding `specloom-mcp` gives agents direct structured tool calls.

Register `specloom-mcp` in your MCP client config:

```json
{
  "mcpServers": {
    "specloom": {
      "command": "npx",
      "args": ["-y", "-p", "specloom", "specloom-mcp", "--dir", "/path/to/your/repo"]
    }
  }
}
```

Or install globally (`npm install -g specloom`) and set `"command": "specloom-mcp"` (check availability with `which specloom-mcp` instead of hardcoding machine-specific `nvm` paths).

Test the server locally with the official MCP Inspector:

```bash
npx @modelcontextprotocol/inspector npx -y -p specloom specloom-mcp --dir /path/to/your/repo
```
