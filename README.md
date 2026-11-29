# SpecLoom 2.0

SpecLoom is an MBSE/Arcadia specification, traceability, and context-pack engine for human engineers and AI coding agents.

It replaces scattered requirements spreadsheets and heavyweight task backlogs with Git-native Markdown + YAML specifications, deterministic SHA-256 human handshakes, and surgical `context_pack` slices.

---

## Key Capabilities

* **Five Arcadia Phases:** Model intent from real-world missions down to executable slices (`oc` → `sc` → `lcomp` → `pcomp` → `fchain`).
* **One-Way Soft Traceability:** Child artifacts reference parents via `realizes`; parent files never need reverse-link edits.
* **Human Handshakes & Delta Drift:** Lock agreed baselines with canonical SHA-256 hashes and detect post-agreement edits automatically.
* **Embedded Verification:** Map `functional_chain` slices directly to your native test runner (`test_paths`) and roll up readiness to operational acceptance checks.
* **Zero Native Dependencies:** Pure Node.js ESM (`>=20`) with no SQLite binaries, no lock files, and safe concurrent reads for parallel agents.
* **Portable Agent Steering:** Phase and orchestrator `skills/*/SKILL.md` files work across AI harnesses without proprietary prompt lock-in.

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
# 1. Scaffold .specloom/, schemas/, and portable skills/
npx specloom init

# 2. Author or draft specs phase by phase using skills/*/SKILL.md
# 3. Validate schemas, links, sequence rules, and coverage gaps
npx specloom check

# 4. Lock agreed artifacts with SHA-256 handshakes
npx specloom handshake --phase 01_operational_capabilities

# 5. Inspect phase readiness and export stakeholder Markdown
npx specloom status
npx specloom export --out docs/specloom_report.md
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
        "specloom-mcp",
        "--dir",
        "/absolute/path/to/your/project"
      ]
    }
  }
}
```

Test the MCP server interactively with the MCP Inspector:

```bash
npx @modelcontextprotocol/inspector npx -y specloom-mcp --dir /absolute/path/to/your/project
```

---

## CLI & MCP Command Summary

| CLI Command (`specloom` / `loom`) | MCP Tool (`specloom-mcp`) | Purpose |
| :--- | :--- | :--- |
| `init` | `specloom_init` | Scaffold `.specloom/`, `schemas/`, and `skills/` idempotently |
| `status` | `specloom_status` | Show handshake counts, drift, and mission readiness rollup |
| `check [--strict]` | `specloom_check` | Validate schemas, one-way refs, sequence rules, and coverage |
| `context <id> [--format json\|md]` | `specloom_context` | Assemble a minimal, read-only `context_pack` for an agent |
| `impact <id>` | `specloom_impact` | Compute upstream/downstream blast radius and mapped files |
| `handshake [--id \| --phase \| --all]` | `specloom_handshake` | Lock agreed artifacts with canonical SHA-256 hashes |
| `export [--out <path>]` | `specloom_export` | Generate consolidated Markdown and acceptance reports |
| `onboard <paths...> --name <slug>` | `specloom_onboard` | Seed an incremental slice from existing source/test paths |
| `upgrade` | `specloom_upgrade` | Refresh bundled `schemas/` and `skills/` without touching `.specloom/` |

---

## What Changed in SpecLoom 2.0 (v6.0.0) & Why

SpecLoom 2.0 (`v6.0.0` on npm) keeps the core V-Model and MBSE/Arcadia discipline while removing friction that slowed down humans and modern coding agents in `v5.x`:

| Area | Previous SpecLoom (`v5.x`) | SpecLoom 2.0 (`v6.0.0`) | Why It Changed |
| :--- | :--- | :--- | :--- |
| **Artifact Model** | 21+ JSON types (`CTX`, `STK`, `UR`, `FR`, `BR`, `NFR`, `CON`, `API`, `DATA`, `TASK`, `SCN`, etc.) | **5 Arcadia phases** (`oc`, `sc`, `lcomp`, `pcomp`, `fchain`) | Cuts bookkeeping overhead while aligning directly with MBSE/Arcadia boundaries. |
| **File Format** | Raw `.json` files requiring a separate doc renderer | **Markdown + YAML frontmatter** | Clean Git diffs, direct human reading, and zero JSON multiline escaping errors. |
| **Traceability** | Mandatory bidirectional links + mandatory `@trace` code tags | **One-way soft links** (`realizes`) + optional `@spec` code mentions | Stops false broken-link failures; primary code mapping lives on `pcomp.code_paths`. |
| **Execution & Testing** | Static `TASK` JSON files + separate `SCN` verification phase | **`functional_chain` slices** mapped to native `test_paths` | Modern agents plan code steps natively; verification runs continuously in development. |
| **Engine & Concurrency** | SQLite (`better-sqlite3`) + `.lock` file | **In-memory graph**, zero native deps, zero locks | Eliminates native compile issues across OSes and unblocks parallel worker agents. |
| **Model Steering** | 19 MCP tools + 16 monolithic MCP prompts | **9 stateless CLI/MCP tools** + portable `SKILL.md` skills | Works across any AI harness without prompt lock-in or context dilution. |

*(Backwards-compatible `loom` and `loom-server` binary aliases remain available alongside `specloom` and `specloom-mcp`.)*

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

---

## License

[MIT](LICENSE)
