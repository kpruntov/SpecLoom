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

### `specloom init`
Scaffolds `.specloom/` (five phase folders), `schemas/`, and `skills/` inside the target directory. Never overwrites existing files.

### `specloom status`
Reports artifact handshake counts (`agreed`, `draft`, `modified`) per phase and rolls up `functional_chain` test readiness to each `operational_capability`.

### `specloom check [--strict]`
Parses all `.specloom/**/*.md` files and checks:
* YAML frontmatter against `schemas/*.schema.json`
* Required Markdown headings per artifact type
* Duplicate artifact IDs and wrong-directory placement
* Broken one-way references (`realizes`, `exchanges_with`, `hosts`, `depends_on`, `logical_components`, `physical_components`)
* Disjoint `code_paths` across `physical_component` files
* Acyclic `depends_on` graphs
* Mermaid `sequenceDiagram` BCE connectivity and non-empty edges on `physical_refined` / `verified` chains

**Default vs. `--strict`:**
* **Default (`specloom check`):** Fails (`exit 1`) only on hard errors (`errors.length > 0`). Reports coverage gaps and un-handshaked drafts as informational/advisory.
* **Strict (`specloom check --strict`):** Fails (`exit 1`) if **any** hard error, **any** advisory coverage gap (`coverage_gaps`), **any** modified baseline (`drift_ids`), or **any** un-handshaked draft (`draft_ids`) exists. Ideal for CI release gates.

### `specloom context <id> [--format json|md]`
Assembles a minimal, read-only `context_pack` centered on `<id>` containing the target specification, participating components (`lcomp_*`/`pcomp_*`), upstream capability intent/criteria, mapped `code_paths` and `test_paths`, and optional `@spec <id>` code mentions. Defaults to `json`; pass `--format md` for concise Markdown.

### `specloom impact <id>`
Builds the derived one-way dependency graph in memory and returns transitive `upstream` ancestors, `downstream` dependents, aggregated `code_paths`, `test_paths`, and optional `@spec <id>` source/test mentions.

### `specloom handshake [--id <id>] [--phase <phase>] [--all]`
Computes canonical SHA-256 hashes (normalizing `\r\n` to `\n` and excluding `status` and `agreed_hash` lines) and updates matching `draft` or `modified` artifacts to `status: agreed`.
* `--id <id>`: Handshake a single artifact (e.g., `--id oc_001`).
* `--phase <phase>`: Handshake all eligible artifacts in one phase (e.g., `--phase 02_system_capabilities` or `--phase system_capability`).
* `--all`: Handshake all eligible artifacts across all phases.

### `specloom export [--out <path>]`
Compiles all five Arcadia phases, handshake tables, Mermaid diagrams, and mission acceptance readiness into one Markdown report. Defaults to `docs/specloom_report.md` relative to the workspace root.

### `specloom onboard <paths...> --name <slice_name>`
Inspects only the specified files or directories in an existing codebase and scaffolds a linked 5-phase draft slice (`oc`, `sc`, `lcomp`, `pcomp`, `logical_draft` `fchain`) pre-populated with discovered `code_paths` and `test_paths`. Never modifies application source files.

### `specloom upgrade`
Overwrites `schemas/` and `skills/` in the target workspace with the latest bundled versions from SpecLoom without touching any user specifications in `.specloom/`.

---

## 3. MCP Server (`specloom-mcp`)

Run over stdio:

```bash
specloom-mcp --dir /path/to/workspace
```

All nine MCP tools are stateless, lock-free, and safe for concurrent calls from parallel agents. Every tool accepts an optional `dir` string parameter to override `--dir`.

| Tool Name | Required Parameters | Optional Parameters | Returns |
| :--- | :--- | :--- | :--- |
| `specloom_init` | — | `dir` | JSON `init_result` |
| `specloom_status` | — | `dir` | JSON `{ report, rollup }` |
| `specloom_check` | — | `dir`, `strict` (`boolean`) | JSON `validation_report` (`isError: true` on fail) |
| `specloom_context` | `id` (`string`) | `dir`, `format` (`"json"` \| `"md"`) | `context_pack` JSON or Markdown |
| `specloom_impact` | `id` (`string`) | `dir` | JSON `impact_report` |
| `specloom_handshake` | — *(one of `id`, `phase`, `all`)* | `dir`, `id`, `phase`, `all` (`boolean`) | JSON `handshake_result` |
| `specloom_export` | — | `dir`, `out` (`string`) | JSON `export_result` |
| `specloom_onboard` | `paths` (`string[]`), `name` (`string`) | `dir` | JSON `onboard_result` |
| `specloom_upgrade` | — | `dir` | JSON `upgrade_result` |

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
