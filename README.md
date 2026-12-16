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
# 1. Scaffold .specloom/, overview.md, schemas/, AGENTS.md, and .agents/skills/
npx specloom init

# 2. Author or draft specs phase by phase using .agents/skills/specloom_*/SKILL.md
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
| `init` | `specloom_init` | Scaffold `.specloom/`, `overview.md`, `schemas/`, `AGENTS.md`, and `.agents/skills/` idempotently |
| `status [--decisions] [--progress]` | `specloom_status` | Show handshake counts, drift, stale children, open decisions, delivery waves, and readiness |
| `check [--strict] [--lint]` | `specloom_check` | Validate schemas, one-way refs, dual-level sequences, and optional STE/glossary lint |
| `context <id> [--format json\|md] [--slice <fchain_id>]` | `specloom_context` | Assemble a minimal, read-only `context_pack` for an agent |
| `impact <id>` | `specloom_impact` | Compute upstream/downstream blast radius and mapped files |
| `handshake [--id \| --phase \| --all] [--dry-run] [--yes]` | `specloom_handshake` | Lock agreed artifacts with canonical SHA-256 hashes |
| `export [--format md\|html\|json\|all] [--out <path>] [--json-out <path>]` | `specloom_export` | Export Markdown report, offline interactive HTML overview, or resolved graph JSON |
| `onboard <paths...> --name <slug>` | `specloom_onboard` | Seed an incremental slice from existing source/test paths |
| `upgrade` | `specloom_upgrade` | Refresh bundled `schemas/`, `.agents/skills/`, and `AGENTS.md` block without touching `.specloom/` |

---

## What's New in v6.3.0

* **Interactive C4 Architecture Tab:** `specloom export --format html` now includes a dedicated **Architecture** tab (`Overview | Architecture | How it works`, deep-linkable via `#architecture`) rendering offline Mermaid C4 component diagrams at both `Physical (PCOMP)` and `Logical (LCOMP)` levels.
* **Hover Executive Tooltips & Sticky Deep-Dive Panel:** Hovering any component box or external actor displays an executive summary tooltip; clicking highlights direct neighbors/edges and populates a sticky engineering deep-dive side panel with runtime stack, interfaces/ports, logical functions (inherited from realized `lcomp_*` at `PCOMP`), code paths, clickable dependency jumps, `Read full spec`, and `Show in Traceability`.
* **Mouse Pan/Zoom & Generic Workspace Support:** Smooth 2D click-and-drag canvas panning, cursor-anchored mouse-wheel zoom, `Center / Fit`, `100%`, `Left → Right` / `Top → Bottom`, `BCE Role` / `Build Wave` grouping, `Mermaid source`, and `Download SVG`. Works generically across single, multi-node, or unhosted workspaces with sequence-derived actor-to-interface links.
* **Non-Breaking Upgrade from v6.2.0:** Zero breaking changes to `.specloom/` specs, schemas, or CLI/MCP commands; simply run `specloom export --format html` to generate the new Architecture view.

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
