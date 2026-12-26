# SpecLoom

SpecLoom is an **architecture governance and coordination layer for AI-native software engineering**.

It pairs Git-native Markdown + YAML specifications, deterministic SHA-256 human handshakes, and surgical `context_pack` slices alongside your existing delivery trackers (Jira, Linear, GitHub Issues), using a lightweight five-phase structure inspired by MBSE/Arcadia.

**Website & Live Interactive Demos:** [kpruntov.github.io/SpecLoom](https://kpruntov.github.io/SpecLoom/) · [SpecLoom Itself](https://kpruntov.github.io/SpecLoom/demo/) · [Agent Firewall](https://kpruntov.github.io/SpecLoom/examples/agent-firewall/) · [Webhook DLQ](https://kpruntov.github.io/SpecLoom/examples/webhook-dlq/)

---

## Key Capabilities

* **Five Arcadia Phases:** Model intent from real-world missions down to executable slices (`oc` → `sc` → `lcomp` → `pcomp` → `fchain`).
* **One-Way Soft Traceability:** Child artifacts reference parents via `realizes`; parent files never need reverse-link edits.
* **Human Handshakes & Delta Drift:** Lock agreed baselines with canonical SHA-256 hashes and detect post-agreement edits automatically.
* **Embedded Verification:** Map `functional_chain` slices directly to your native test runner (`test_paths`) and roll up readiness to operational acceptance checks.
* **Zero Native Dependencies:** Pure Node.js ESM (`>=20`) with no SQLite binaries, no JVM/Java needed for JUnit XML, no lock files, and safe concurrent reads for parallel agents.
* **Portable Agent Steering:** Bounded `AGENTS.md` workflow guidance, `.agents/skills/specloom_*/SKILL.md` phase/orchestrator skills, `.github/agents/specloom.agent.md`, and optional `--harness claude|cursor|copilot|all` slash commands work across AI harnesses without lock-in.

---

## When to Use (and When to Skip)

* **Skip SpecLoom** for small scripts, prototypes, or single-file tools.
* **Use SpecLoom** when multiple AI sessions or engineers share one repo and need locked boundaries.
* **Token savings on this repo:** 37 `.specloom/` files total `~22,900` tokens. `specloom context pcomp_005 --format md` is `~3,760` tokens (~84% smaller). Savings grow as repos scale.

---

## Installation

**Prerequisites:** Node.js `>=20.0.0`.

Run directly with `npx` (no installation required):

```bash
npx specloom --help
```

Or install in a project or globally:

```bash
# Project dev dependency
npm install --save-dev specloom

# Global CLI + MCP binaries
npm install -g specloom
```

---

## 3-Minute Quickstart

### Greenfield Project

```bash
# 1. Scaffold .specloom/, overview.md, schemas/, AGENTS.md, .agents/skills/, and .github/agents/specloom.agent.md
npx specloom init

# 2. Author or draft specs phase by phase using .agents/skills/specloom_*/SKILL.md
# 3. Validate schemas, links, sequence rules, and coverage gaps
npx specloom check

# 4. Lock agreed artifacts with SHA-256 handshakes
npx specloom handshake --phase 01_operational_capabilities

# 5. Inspect build waves, parallel-ready slices, reverse code impact, and export overviews
npx specloom status --progress
npx specloom impact --changed
npx specloom export --out docs/specloom_report.md
npx specloom export --format html
```

### Existing Codebase (Brownfield Incremental Slice)

```bash
# Seed a draft 5-phase slice around only the active paths you plan to change
npx specloom onboard src/billing tests/billing.test.ts --name billing

# Validate without blocking on untouched legacy modules
npx specloom check
```

---

## MCP Server Integration

SpecLoom exposes a thin, stateless stdio MCP server (`specloom-mcp`, with `loom-server` alias) for Cursor, Claude Desktop, Gemini CLI, and Antigravity.

Add this configuration to your MCP client settings:

```json
{
  "mcpServers": {
    "specloom": {
      "command": "npx",
      "args": [
        "-y",
        "-p",
        "specloom",
        "specloom-mcp",
        "--dir",
        "/absolute/path/to/your/project"
      ]
    }
  }
}
```

Or install globally (`npm install -g specloom`) and use `"command": "specloom-mcp"` (verify with `which specloom-mcp` instead of hardcoding machine-specific `nvm` paths).

Test the MCP server interactively with the MCP Inspector:

```bash
npx @modelcontextprotocol/inspector npx -y -p specloom specloom-mcp --dir /absolute/path/to/your/project
```

---

## CLI & MCP Command Summary

| CLI Command (`specloom` / `loom`) | MCP Tool (`specloom-mcp`) | Purpose |
| :--- | :--- | :--- |
| `init [--harness <targets>]` | `specloom_init` | Scaffold `.specloom/`, `overview.md`, `schemas/`, `AGENTS.md`, `.agents/skills/`, `.github/agents/specloom.agent.md`, and optional slash-command adapters |
| `status [--decisions] [--progress] [--junit <path>]` | `specloom_status` | Show handshake counts, drift, stale children, open/resolved decisions, parallel-ready waves, JUnit XML results (Vitest, pytest, Go, Rust), and readiness |
| `check [--strict] [--lint] [--junit <path>]` | `specloom_check` | Validate schemas, refs, sequences, STE/budget lint, and optional JUnit XML gate (`--strict` fails on failed or `0`-case chains) |
| `context <id> [--format json\|md] [--slice <fchain_id>]` | `specloom_context` | Assemble a minimal, read-only `context_pack` with `~N tokens` size estimate |
| `impact [id] [--files <paths...>] [--changed [base]] [--format text\|md] [--junit <path>]` | `specloom_impact` | Compute forward blast radius or reverse code-to-spec impact (with PR-ready `--format md` output) |
| `handshake [--id \| --phase \| --all] [--dry-run] [--yes]` | `specloom_handshake` | Lock agreed artifacts with canonical SHA-256 hashes |
| `export [--format md\|html\|json\|all] [--out <path>] [--json-out <path>] [--split-vendor] [--junit <path>]` | `specloom_export` | Export Markdown report, standalone offline HTML overview, or resolved graph JSON |
| `onboard <paths...> --name <slug>` | `specloom_onboard` | Seed an incremental slice with manifest-detected `runtime_stack` and inferred `component_role` |
| `upgrade [--harness <targets>]` | `specloom_upgrade` | Refresh `schemas/`, `.agents/skills/`, `AGENTS.md`, `.github/agents/specloom.agent.md`, and harness adapters without touching `.specloom/` |

---

## What's New in v6.4.x

* **Standalone HTML, External Systems & C4 `Trace flow`:** `specloom export --format html` now defaults to a single self-contained offline HTML file (`--split-vendor` opts out to sibling `vendor/` assets). Optional `external_systems` on `sc_*` render separately on the right side of C4 diagrams, and the new `Trace flow` overlay walks functional chains step by step.
* **Reverse Code-to-Spec Impact & JUnit XML Ingestion:** Trace git diffs or file lists back to affected specs with `specloom impact --changed [base]` / `--files <paths...>` (and `specloom_impact`), and roll up zero-dependency JUnit XML pass/fail results via `--junit <path>` on `status` and `export`.
* **Multi-Team & Agent Delivery:** `status --progress` and the HTML Delivery tab add a **"Ready to Build in Parallel"** strip with copy-ready `specloom context <id> --format md` commands; `open_decisions` supports `resolution` / `resolved_at` as a lightweight resolved-decision log; `onboard` detects `runtime_stack` from manifests and infers `component_role`; and `context` / `check --lint` guard slice token budgets (`~N tokens`, `>8000` advisory).
* **Updated Skills, Docs & Copilot Agent:** All 6 bundled skills, `AGENTS.md`, and `docs/*` are synced to v6.4, and `init` / `upgrade` now scaffold `.github/agents/specloom.agent.md` for VS Code / GitHub Copilot.
* **Non-Breaking Upgrade from v6.3.x:** Run `specloom upgrade` in existing workspaces to refresh schemas, `.agents/skills/`, `AGENTS.md`, and `.github/agents/specloom.agent.md` without touching `.specloom/` specs.

*(See [CHANGELOG.md](CHANGELOG.md) for previous releases, v5 → v6 changes, and migration guides. Backwards-compatible `loom` and `loom-server` binary aliases remain available.)*

---

## Process & RACI Matrix

SpecLoom pairs fast AI drafting with strict human accountability. AI agents draft structured artifacts, assemble `context_pack` slices, and implement tested vertical slices; human roles review summaries, record `handshake` sign-offs, and remain accountable for business intent and architectural boundaries.

1. **Operational Capabilities (`oc_*`):** Product Owner defines real-world actors, missions, and `## Mission Acceptance Checks`.
2. **System Capabilities (`sc_*`):** System Architect / Analyst translates missions into black-box behavior, rules, constraints, and acceptance criteria.
3. **Logical & Physical Architecture (`lcomp_*`, `pcomp_*`):** System Architect and Developer define cohesive components, interfaces, and disjoint `code_paths`.
4. **Functional Chains (`fchain_*`):** Developer and Architect bind end-to-end sequences and native `test_paths` (with optional early `logical_draft` chains in Phase 3 for complex systems).
5. **Implementation & Verification:** Developer and AI coding agents (or parallel workers under Orchestration Mode) implement each slice and prove `## Verification Criteria` via native automated tests.
6. **Mission Acceptance:** Product Owner validates delivered software against rolled-up chain test readiness and each `oc_*`'s `## Mission Acceptance Checks`.

| Phase / Activity | AI Agent | Product Owner | System Architect / Analyst | Developer |
| :--- | :---: | :---: | :---: | :---: |
| **01 Operational Capabilities (`oc_*`)** | R | **A** | C | I |
| **02 System Capabilities (`sc_*`)** | R | C | **A** | C |
| **03 Logical Architecture (`lcomp_*`)** | R | I | **A** | C |
| **04 Physical Architecture (`pcomp_*`)** | R | I | C | **A** |
| **05 Functional Chains (`fchain_*`)** | R | I | C | **A** |
| **Implementation & Native Testing** | R | I | C | **A** |
| **Mission Acceptance** | C | **A** | C | C |

*(**R** = Responsible, **A** = Accountable, **C** = Consulted, **I** = Informed)*

---

## Documentation

* **[Quickstart Guide](docs/quickstart.md)** — Greenfield, brownfield, and MCP setup walkthrough.
* **[CLI & MCP Reference](docs/cli_and_mcp_reference.md)** — Complete flags, exit codes, `--strict` rules, and MCP JSON payloads.
* **[Methodology, Skills & Orchestration](docs/methodology_and_skills.md)** — The five Arcadia phases, BCE connectivity rules, handshakes, and parallel agent orchestration.
* **[Changelog](CHANGELOG.md)** — Release history and upgrade notes across v6.x.

---

## License

[MIT](LICENSE)
