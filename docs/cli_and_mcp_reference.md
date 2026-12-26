# CLI & MCP Reference

SpecLoom exposes identical deterministic engine operations through a CLI (`specloom`, with `loom` alias) and a stateless stdio MCP server (`specloom-mcp`, with `loom-server` alias).

---

## 1. Binaries & Global Options

| Binary | Role |
| :--- | :--- |
| `specloom` | Primary CLI executable |
| `loom` | Backwards-compatible CLI alias |
| `specloom-mcp` | Primary stdio MCP server |
| `loom-server` | Backwards-compatible stdio MCP alias |

### Global CLI Flags

| Flag | Description |
| :--- | :--- |
| `--dir <path>` | Override workspace root directory (defaults to current working directory) |
| `--json` | Print deterministic JSON output instead of human-readable text |
| `-V`, `--version` | Print installed SpecLoom version |
| `-h`, `--help` | Show command help |

### Exit Codes

* `0` — Command succeeded (or `check` passed).
* `1` — Validation failed (`check` / `check --strict`) or runtime error (missing artifact ID, invalid arguments).

---

## 2. CLI Commands

### `specloom init [--harness <targets>]`
Scaffolds `.specloom/` (five phase folders + starter `overview.md`), `schemas/`, `.agents/skills/specloom_*/SKILL.md`, a bounded SpecLoom workflow block in root `AGENTS.md`, and `.github/agents/specloom.agent.md` for VS Code / GitHub Copilot. Optional `--harness <targets>` (`claude`, `cursor`, `copilot`, or `all`, comma-separated) and auto-detected `.claude/`, `.cursor/`, or `.github/prompts/` directories also scaffold thin slash-command wrappers (`specloom-draft`, `specloom-slice`, `specloom-impact`) and `.cursor/rules/specloom.mdc`. Never overwrites existing specification files, `.github/agents/specloom.agent.md`, existing harness files, or user-authored content outside `<!-- specloom:start -->` markers.

### `specloom status [--decisions] [--progress] [--junit <path>]`
Reports artifact handshake counts (`agreed`, `draft`, `modified`) per phase, lists stale `agreed` downstream children of `modified` parents, prints structured `open_decisions` grouped by owner (split into **Open** vs. **Resolved** when `resolution` / `resolved_at` are set; pass `--decisions` to show only decisions), summarizes optional `.specloom/progress.yaml` (`not_started` / `in_progress` / `implemented` for `pcomp_*`; `not_started` / `in_progress` / `verified` for `fchain_*`), and rolls up `functional_chain` test-file coverage (`chains with test files`, or `external_only` when covered by `external_realizations`) to each `operational_capability`.
* `--progress`: Prints topological `pcomp.depends_on` build waves, a **"Ready to Build in Parallel"** list with copy-ready `specloom context <id> --format md` commands for unblocked modules, `code_paths`/`test_paths` presence, `blocked_by`, and `.specloom/progress.yaml` delivery state/notes.
* `--junit <path>`: Ingests a standard JUnit XML test report (emitted by Vitest, pytest, Go, Rust, etc. — zero Java/JVM required) to match `test_paths` against live pass/fail chain counts and capability rollup.

### `specloom check [--strict] [--lint] [--junit <path>]`
Parses all `.specloom/**/*.md` files and checks:
* YAML frontmatter against `schemas/*.schema.json` (including optional `open_decisions` with `resolution` / `resolved_at`, `external_realizations`, and `external_systems` on `sc_*`)
* Optional `.specloom/progress.yaml` against `schemas/progress.schema.json` (`invalid_progress_file`, `broken_progress_reference`, and non-blocking `progress_missing_files` advisories)
* Required Markdown headings per artifact type
* Duplicate artifact IDs and wrong-directory placement
* Broken one-way references (`realizes`, `exchanges_with`, `hosts`, `depends_on`, `logical_components`, `physical_components`)
* Disjoint `code_paths` across `physical_component` files
* Acyclic `depends_on` graphs
* All Mermaid `sequenceDiagram` blocks (`%% level: logical` / `%% level: physical`) recognizing `sc_*.external_systems` as valid external actors and using effective `pcomp` BCE roles derived from `realizes` (plus non-empty edges on `physical_refined` / `verified` chains)
* Non-blocking architectural advisories (dual-level refinement consistency, sequence request names matching `logical_functions`/`interfaces`, `exchanges_with` symmetry)
* `missing_test_file` advisories for `verified` chains referencing nonexistent `test_paths`
* With `--lint`: non-blocking STE sentence length (> 25 words), acceptance/verification checklist count (outside 3–5), `.specloom/terms.yaml` (`banned` / `preferred`) glossary checks, and `context_budget_exceeded` advisories when a `pcomp_*` or `fchain_*` slice context pack exceeds `8000` estimated tokens
* With `--junit <path>`: reads standard JUnit XML (Vitest, pytest, Go, Rust, etc. — zero Java/JVM required) and emits `junit_failed` or `junit_not_run` advisories when any chain fails or runs `0` cases (failing under `--strict`)

**Default vs. `--strict`:**
* **Default (`specloom check`):** Fails (`exit 1`) only on hard errors (`errors.length > 0`). Reports coverage gaps, un-handshaked drafts, and JUnit failures/missing runs as informational/advisory.
* **Strict (`specloom check --strict`):** Fails (`exit 1`) if **any** hard error, **any** advisory coverage gap (`coverage_gaps`), **any** modified baseline (`drift_ids`), **any** un-handshaked draft (`draft_ids`), or (with `--junit <path>`) **any** failed or `0`-case functional chain exists. Ideal for CI release gates.

### `specloom context <id> [--format json|md] [--slice <fchain_id>]`
Assembles a minimal, read-only `context_pack` centered on `<id>` containing the target specification, participating components (`lcomp_*`/`pcomp_*`), upstream capability intent/criteria, optional `.specloom/progress.yaml` delivery state/notes, mapped `code_paths` and `test_paths`, and optional `@spec <id>` code mentions. When targeting a `physical_component`, also attaches `test_paths` and `## Verification Criteria` from referencing functional chains; pass `--slice <fchain_id>` to scope to a single chain. Defaults to `json` (including `estimated_tokens`); pass `--format md` for concise Markdown (including `- Estimated size: ~N tokens`).

### `specloom impact [id] [--files <paths...>] [--changed [base]] [--format text|md] [--junit <path>]`
Builds the derived one-way dependency graph in memory for either forward or reverse impact analysis:
* `specloom impact <id>`: Returns transitive `upstream` ancestors, `downstream` dependents, aggregated `code_paths`, `test_paths`, and optional `@spec <id>` source/test mentions.
* `specloom impact --files <paths...>` / `specloom impact --changed [base]`: Performs reverse code-to-spec impact lookup from explicit file paths or git working-tree changes (optionally diffed against `<base>`), returning matched `pcomp_*`, affected `fchain_*`, `lcomp_*`, `sc_*`, `oc_*`, `test_paths`, and unmatched files.
* `--format md`: Outputs a PR-ready Markdown table prefixed with `<!-- specloom-pr-impact -->` (ideal for updating one GitHub PR comment in CI). Pair with `--junit <path>` to append chain pass/fail test results.

### `specloom handshake [--id <id>] [--phase <phase>] [--all] [--dry-run] [-y|--yes]`
Computes canonical SHA-256 hashes (normalizing `\r\n` to `\n` and excluding `status` and `agreed_hash` lines) and updates matching `draft` or `modified` artifacts to `status: agreed`.
* `--id <id>`: Handshake a single artifact (e.g., `--id oc_001`).
* `--phase <phase>`: Exact phase filter (`oc`, `sc`, `lcomp`, `pcomp`, `fchain` | `operational_capability`, `system_capability`, `logical_component`, `physical_component`, `functional_chain` | `01_operational_capabilities..05_functional_chains`).
* `--all`: Handshake all eligible artifacts across all phases.
* `--dry-run`: Preview matching artifact IDs without writing files.
* `-y`, `--yes`: Skip interactive confirmation when handshaking multiple artifacts on a TTY.

### `specloom export [--format md|html|json|all] [--out <path>] [--json-out <path>] [--split-vendor] [--junit <path>]`
Compiles stakeholder documentation and interactive overview artifacts from `.specloom/` and live validation/graph controllers:
* `--format md` *(default)*: Writes consolidated Markdown covering all five Arcadia phases, handshake tables, Mermaid diagrams, and mission acceptance readiness (defaults to `docs/specloom_report.md`).
* `--format html`: Writes a **single standalone offline HTML overview** (defaults to `docs/specloom_overview.html`) with lazily loaded inline MIT-licensed `marked` and `mermaid`. Renders Traceability, Architecture C4 (hover tooltips, deep-dive panel, pan/zoom, External Actors vs. External Systems, and `Trace flow` chain overlay), Delivery (**Ready to Build in Parallel** + JUnit badges), Decisions (collapsible Resolved Decisions log), and How It Works.
* `--format json`: Writes the resolved overview graph JSON without raw Markdown bodies (defaults to `docs/specloom_graph.json`).
* `--format all`: Writes Markdown, HTML, and JSON together (pass `--out <dir>` to place all files in one directory).
* `--json-out <path>`: Optional override path for JSON output when using `json` or `all`.
* `--split-vendor`: Opt out of standalone HTML to copy bundled `marked` and `mermaid` assets into a sibling `vendor/` folder instead.
* `--junit <path>`: Ingest a JUnit XML test report into Markdown (`### JUnit Test Results`), JSON, and HTML exports.

### `specloom onboard <paths...> --name <slice_name>`
Inspects only the specified files or directories in an existing codebase and scaffolds a linked 5-phase draft slice (`oc`, `sc`, `lcomp`, `pcomp`, `logical_draft` `fchain`) pre-populated with discovered `code_paths` and `test_paths`. Automatically detects `runtime_stack` from project manifests (`package.json`, `pyproject.toml`, `requirements.txt`, `go.mod`, `Cargo.toml`, `pom.xml`, `build.gradle*`, plus file-extension fallback) and infers `component_role` (`storage`, `interface`, or `controller`) from path conventions. Never modifies application source files.

### `specloom upgrade [--harness <targets>]`
Overwrites `schemas/`, `.agents/skills/specloom_*/SKILL.md` (plus legacy `skills/` if already present), the bounded SpecLoom block in `AGENTS.md`, `.github/agents/specloom.agent.md`, and requested or detected `--harness` adapters (`claude`, `cursor`, `copilot`, `all`) without touching any user specifications in `.specloom/`.

---

## 3. MCP Server (`specloom-mcp`)

Run over stdio:

```bash
specloom-mcp --dir /path/to/workspace
```

All nine MCP tools are stateless, lock-free, and safe for concurrent calls from parallel agents. Every tool accepts an optional `dir` string parameter to override `--dir`.

| Tool Name | Required Parameters | Optional Parameters | Returns |
| :--- | :--- | :--- | :--- |
| `specloom_init` | — | `dir`, `harness` (`string[]`: `claude`, `cursor`, `copilot`, `all`) | JSON `init_result` |
| `specloom_status` | — | `dir`, `junit_path` (`string`) | JSON `{ report, rollup, stale_children, open_decisions, delivery_progress }` |
| `specloom_check` | — | `dir`, `strict` (`boolean`), `lint` (`boolean`), `junit_path` (`string`) | JSON `validation_report` (`isError: true` on fail) |
| `specloom_context` | `id` (`string`) | `dir`, `format` (`"json"` \| `"md"`), `slice` (`string`) | `context_pack` JSON (with `estimated_tokens`) or Markdown |
| `specloom_impact` | — *(one of `id`, `files`, or `changed: true`)* | `dir`, `id` (`string`), `files` (`string[]`), `changed` (`boolean`), `base` (`string`), `format` (`"json"` \| `"md"`), `junit_path` (`string`) | JSON `impact_report` / `file_impact_report` or PR Markdown |
| `specloom_handshake` | — *(one of `id`, `phase`, `all`)* | `dir`, `id`, `phase`, `all` (`boolean`), `dry_run` (`boolean`) | JSON `handshake_result` |
| `specloom_export` | — | `dir`, `format` (`"md"` \| `"html"` \| `"json"` \| `"all"`), `out` (`string`), `json_out` (`string`), `split_vendor` (`boolean`), `junit_path` (`string`) | JSON `export_result` |
| `specloom_onboard` | `paths` (`string[]`), `name` (`string`) | `dir` | JSON `onboard_result` |
| `specloom_upgrade` | — | `dir`, `harness` (`string[]`: `claude`, `cursor`, `copilot`, `all`) | JSON `upgrade_result` |

Example MCP tool call payload for `specloom_context`:

```json
{
  "name": "specloom_context",
  "arguments": {
    "id": "fchain_001",
    "format": "md"
  }
}
```

Example MCP tool call payload for reverse `specloom_impact`:

```json
{
  "name": "specloom_impact",
  "arguments": {
    "changed": true
  }
}
```
