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
* `.specloom/01_operational_capabilities/` through `05_functional_chains/`
* `schemas/*.schema.json` (JSON Schema Draft 2020-12 definitions)
* `skills/*/SKILL.md` (portable phase and orchestrator agent instructions)

### Step 2: Author Phase 1 (`oc_001`) and Check It

Create `.specloom/01_operational_capabilities/oc_001_user_onboarding.md` following `skills/operational_capabilities/SKILL.md`:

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

After reviewing and refining Phase 1 with stakeholders, lock the baseline:

```bash
npx specloom handshake --phase 01_operational_capabilities
```

Repeat the same Propose → Check → Handshake loop through System Capabilities (`02_system_capabilities`), Logical Architecture (`03_logical_architecture`), Physical Architecture (`04_physical_architecture`), and Functional Chains (`05_functional_chains`).

### Step 4: Slice Context & Export Reports

During implementation, pull only the relevant slice for an agent or worker:

```bash
npx specloom context fchain_001 --format md
```

Before CI merge or stakeholder review, run strict validation and export a consolidated Markdown report:

```bash
npx specloom check --strict
npx specloom export --out docs/specloom_report.md
```

---

## 3. Brownfield Walkthrough (Existing Codebase)

You do not need to document an entire legacy repository upfront. Target only the active module you plan to change:

```bash
npx specloom onboard src/billing tests/billing.test.ts --name billing
```

This scans only `src/billing` and `tests/billing.test.ts` and generates a linked 5-phase draft slice (`oc_001` through `fchain_001`) pre-populated with your discovered `code_paths` and `test_paths` without editing any source code.

Refine the generated Markdown files, check validity (`npx specloom check`), and handshake (`npx specloom handshake --all`) before making code changes.

---

## 4. Connect an AI Agent via MCP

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
