# SpecLoom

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

# 5. Inspect phase readiness and export stakeholder Markdown or offline HTML
npx specloom status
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
| `init` | `specloom_init` | Scaffold `.specloom/`, `schemas/`, and `skills/` idempotently |
| `status [--decisions] [--progress]` | `specloom_status` | Show handshake counts, drift, stale children, open decisions, delivery waves, and readiness |
| `check [--strict] [--lint]` | `specloom_check` | Validate schemas, one-way refs, dual-level sequences, and optional STE/glossary lint |
| `context <id> [--format json\|md] [--slice <fchain_id>]` | `specloom_context` | Assemble a minimal, read-only `context_pack` for an agent |
| `impact <id>` | `specloom_impact` | Compute upstream/downstream blast radius and mapped files |
| `handshake [--id \| --phase \| --all] [--dry-run] [--yes]` | `specloom_handshake` | Lock agreed artifacts with canonical SHA-256 hashes |
| `export [--format md\|html\|json\|all] [--out <path>] [--json-out <path>]` | `specloom_export` | Export Markdown report, offline interactive HTML overview, or resolved graph JSON |
| `onboard <paths...> --name <slug>` | `specloom_onboard` | Seed an incremental slice from existing source/test paths |
| `upgrade` | `specloom_upgrade` | Refresh bundled `schemas/` and `skills/` without touching `.specloom/` |

---

## What Changed in SpecLoom v6 & Why

SpecLoom (`v6.x` on npm) keeps the core V-Model and MBSE/Arcadia discipline while removing friction that slowed down humans and modern coding agents in `v5.x`:

| Area | Previous SpecLoom (`v5.x`) | SpecLoom (`v6.x`) | Why It Changed |
| :--- | :--- | :--- | :--- |
| **Artifact Model** | 21+ JSON types (`CTX`, `STK`, `UR`, `FR`, `BR`, `NFR`, `CON`, `API`, `DATA`, `TASK`, `SCN`, etc.) | **5 Arcadia phases** (`oc`, `sc`, `lcomp`, `pcomp`, `fchain`) | Cuts bookkeeping overhead while aligning directly with MBSE/Arcadia boundaries. |
| **File Format** | Raw `.json` files requiring a separate doc renderer | **Markdown + YAML frontmatter** | Clean Git diffs, direct human reading, and zero JSON multiline escaping errors. |
| **Traceability** | Mandatory bidirectional links + mandatory `@trace` code tags | **One-way soft links** (`realizes`) + optional `@spec` code mentions | Stops false broken-link failures; primary code mapping lives on `pcomp.code_paths`. |
| **Execution & Testing** | Static `TASK` JSON files + separate `SCN` verification phase | **`functional_chain` slices** mapped to native `test_paths` | Modern agents plan code steps natively; verification runs continuously in development. |
| **Engine & Concurrency** | SQLite (`better-sqlite3`) + `.lock` file | **In-memory graph**, zero native deps, zero locks | Eliminates native compile issues across OSes and unblocks parallel worker agents. |
| **Model Steering** | 19 MCP tools + 16 monolithic MCP prompts | **9 stateless CLI/MCP tools** + portable `SKILL.md` skills | Works across any AI harness without prompt lock-in or context dilution. |

*(Backwards-compatible `loom` and `loom-server` binary aliases remain available alongside `specloom` and `specloom-mcp`.)*

---

## What's New in v6.2.0

* **Optional `.specloom/progress.yaml`:** Track coarse delivery states (`not_started`, `in_progress`, `implemented`, `verified`) plus optional 1-line handoff `note` entries per `pcomp_*` and `fchain_*` without altering `.specloom/01..05/` specs or `agreed_hash`.
* **Topological `depends_on` Waves & Status:** `specloom status --progress` (along with `delivery_progress` in `specloom_status` and a compact summary in default `specloom status`) computes ordered implementation waves from `pcomp.depends_on`, checks on-disk `code_paths`/`test_paths` presence, and highlights `blocked_by` dependencies.
* **Validation & Context Surfacing:** `specloom check` validates `.specloom/progress.yaml` against `schemas/progress.schema.json` (`invalid_progress_file`, `broken_progress_reference`, non-blocking `progress_missing_files`), and `specloom context` appends a `## Delivery Progress` section.
* **Interactive HTML Delivery View:** `specloom export --format html` now shows bottom-right delivery state badges on graph cards, a **Delivery** stat card with a segmented bar in the summary band, a dedicated `#delivery` section listing topological waves and functional chains, and delivery status in the list view and side panel.
* **Non-Breaking Upgrade from v6.1.0:** Zero breaking changes to `.specloom/` specs or existing CLI/MCP contracts; run `specloom upgrade` in a workspace to refresh `schemas/progress.schema.json` and `skills/orchestrator/SKILL.md`.

---

## What's New in v6.1.0

* **Interactive Offline HTML & Graph JSON Export:** `specloom export --format html|json|all` (default remains `md`) generates an interactive 5-phase capability map, coverage/exchange/actor matrices, open decisions view, live resolution report, and Markdown + Mermaid reader with bundled offline `vendor/` assets (`marked` and `mermaid`).
* **Dual-Level Sequences & Effective `pcomp` Roles:** `check` now validates **every** `sequenceDiagram` block in a `functional_chain` (supporting `%% level: logical` and `%% level: physical` together), derives effective BCE roles for each `pcomp_*` from its `realizes` `lcomp_*` list, and emits non-blocking architectural advisories for refinement alignment, sequence request names vs. `logical_functions`/`interfaces`, and `exchanges_with` symmetry.
* **Safer Handshakes:** `handshake` adds `--dry-run`, interactive confirmation when matching multiple artifacts (`-y`/`--yes` for scripts), and exact `--phase` matching (`oc`, `sc`, `lcomp`, `pcomp`, `fchain`, artifact type, or phase directory) documented in `--help`.
* **Stale Children, Open Decisions & External OCs:** `status` highlights `agreed` downstream children whose upstream parent is `modified`, surfaces structured `open_decisions` grouped by owner (`status --decisions`), and recognizes `external_realizations` on `oc_*` (`external_only`, suppressing false `uncovered_operational_capability` gaps).
* **Module Context Packs & `--slice`:** `context pcomp_XXX` now attaches `test_paths` and `## Verification Criteria` from referencing functional chains, with `--slice <fchain_id>` to focus on one vertical slice.
* **Advisory STE & Glossary Lint:** `check --lint` adds non-blocking checks for checklist counts (`3–5`), sentence length (`<= 25` words), and optional `.specloom/terms.yaml` (`banned` / `preferred` terms).
* **Honest Readiness & Reduced Noise:** Status/export rollups report `"chains with test files"`, and `check` emits `missing_test_file` only once a chain reaches `refinement_stage: verified`.
* **Portable MCP Config:** Fixed the MCP setup snippet to `npx -y -p specloom specloom-mcp --dir <path>` and added global `specloom-mcp` guidance.

### Migrating from v6.0.x to v6.1.0

Existing `v6.0.x` `.specloom/` specifications remain **100% compatible** with zero required rewrites, and `specloom export` still defaults to Markdown (`md`):

1. **Update the package:**
   ```bash
   npm install -g specloom@latest   # or npm install --save-dev specloom@latest
   ```
2. **Refresh bundled schemas & skills:** Run `specloom upgrade` in each repository so `schemas/*.schema.json` (adding optional `open_decisions` and `external_realizations`) and `skills/*/SKILL.md` are updated without touching `.specloom/`.
3. **Update automated scripts (if applicable):**
   - Replace any partial substring `--phase` values (e.g., `--phase operational`) with exact values (`oc`, `operational_capability`, or `01_operational_capabilities`).
   - Add `--yes` to non-interactive TTY scripts calling `handshake` on multiple artifacts (or preview safely first with `--dry-run`).
4. **Fix MCP client configuration:** Update any `.vscode/mcp.json` or editor config using `"args": ["-y", "specloom-mcp", ...]` to:
   ```json
   "args": ["-y", "-p", "specloom", "specloom-mcp", "--dir", "/absolute/path/to/your/project"]
   ```
   *(Or use `"command": "specloom-mcp"` after a global install; verify with `which specloom-mcp`.)*
5. **Run checks & try the new overview:**
   ```bash
   specloom check          # review any new non-blocking architectural advisories
   specloom check --lint   # optional STE & .specloom/terms.yaml glossary check
   specloom export --format html
   ```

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
