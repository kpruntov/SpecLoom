# Changelog

All notable changes to SpecLoom are documented in this file.

---

## v6.5.0

* **Multi-Harness Agent Adapters (`--harness` + auto-detect):** `init` / `upgrade --harness claude|cursor|copilot|all` (and auto-detected `.claude/`, `.cursor/`, `.github/prompts/` directories) scaffold and refresh thin `/specloom-draft`, `/specloom-slice`, and `/specloom-impact` slash-command wrappers plus `.cursor/rules/specloom.mdc`.
* **CI JUnit XML Evidence Gate (`check --strict --junit <path>`):** `check` and `specloom_check` ingest standard JUnit XML (Vitest, pytest, Go, Rust, etc. — zero Java/JVM required), emitting `junit_failed` or `junit_not_run` advisories by default and failing `--strict` when any chain fails or runs `0` cases.
* **PR-Ready Reverse Impact Markdown & GitHub Workflow:** `impact --format md` (and `specloom_impact`) with optional `--junit <path>` emits a `<!-- specloom-pr-impact -->` Markdown summary table; added dogfooded `.github/workflows/pr-impact.yml`.
* **"Challenge Before Drafting" in Phase Skills:** Phase 1–4 bundled skills require surfacing 2–3 concrete edge cases or boundary risks and recording unresolved choices in `open_decisions` before proposing a handshake.
* **HTML Overview UX, Live GitHub Pages & Runnable Examples:** Added a dismissible `Quick start:` bar and collapsed-by-default delivery waves in `assets/specviz/template.html`, launched the GitHub Pages site (`site/index.html` with comparison table and inline SVG C4 preview), and added two runnable zero-DB TypeScript examples (`examples/agent-firewall/`, `examples/webhook-dlq/`) verified in CI and published live.
* **Non-Breaking Upgrade from v6.4.x:** Run `specloom upgrade` (optionally with `--harness claude|cursor|copilot|all`) to refresh schemas, skills, `AGENTS.md`, and IDE adapters without touching `.specloom/`.

---

## v6.4.0

* **Standalone Single-File HTML Overview & `--split-vendor`:** `specloom export --format html` now defaults to a single self-contained offline HTML file lazily loading inline MIT-licensed `marked` and `mermaid`; pass `--split-vendor` to opt out to a sibling `vendor/` folder.
* **External Systems & C4 `Trace flow` Overlay:** Added optional `external_systems` on `sc_*` (rendered on the right side of C4 diagrams and accepted as valid BCE sequence actors) plus a `Trace flow` functional-chain overlay with step-by-step walkthrough on the Architecture tab.
* **Reverse Code-to-Spec Impact:** Added `specloom impact --files <paths...>` and `specloom impact --changed [base]` (plus `files` / `changed` / `base` on `specloom_impact`) to trace changed files back to affected `pcomp_*`, `fchain_*`, `lcomp_*`, `sc_*`, `oc_*`, and `test_paths`.
* **Zero-Dependency JUnit XML Test Ingestion:** Added `--junit <path>` to `specloom status` and `specloom export` (and `junit_path` on `specloom_status` / `specloom_export`) to roll up live pass/fail test counts across CLI, Markdown, JSON, and HTML exports.
* **Multi-Team & Agent Delivery Enhancements:**
  * **"Ready to Build in Parallel"** unblocked-module list with copy-ready `specloom context <id> --format md` commands in `status --progress` and the HTML Delivery tab.
  * **Lightweight Decision Resolution Log:** Optional `resolution` and `resolved_at` fields on `open_decisions` across all four schemas, splitting Open vs. Resolved in `status` and adding a collapsible Resolved Decisions log in HTML exports.
  * **Smarter Brownfield `onboard`:** Automatic `runtime_stack` detection from manifests (`package.json`, `pyproject.toml`, `requirements.txt`, `go.mod`, `Cargo.toml`, `pom.xml`, `build.gradle*`, plus extension fallback) and `component_role` inference (`storage` / `interface` / `controller`).
  * **Context Budget Guard:** Added `estimated_tokens` (`~N tokens`) in `specloom context` plus non-blocking `context_budget_exceeded` (`>8000` tokens) advisories in `specloom check --lint`.
* **Updated Skills, `AGENTS.md`, Docs & VS Code Copilot Agent:** Updated all 6 bundled skills, `AGENTS.md`, and `docs/*`, and added `.github/agents/specloom.agent.md` scaffolding to `init` and `upgrade`.
* **Non-Breaking Upgrade from v6.3.x:** Run `specloom upgrade` in existing workspaces to refresh schemas, `.agents/skills/`, `AGENTS.md`, and `.github/agents/specloom.agent.md`.

---

## v6.3.1

* **Fixed C4 Hover, Click, Pan & Zoom Interactions:** Replaced remaining `el_by_id` tooltip lookups in `assets/specviz/template.html` with `$('arch-tooltip')` so hover executive summaries, box clicks, mouse drag-pan, and wheel-zoom work without `ReferenceError`.
* **Fixed Deep-Dive Panel `null` Strings:** Added `set_children` in `assets/specviz/template.html` to flatten child arrays and drop `null`/`false` values, eliminating literal `"null"` text nodes in the Architecture side panel and properly rendering deployment node header buttons.
* **Template Static Check Regression Guard:** Added a TypeScript `checkJs` undefined-identifier check for exported HTML inline scripts in `tests/fchain_005_rollup_and_export.test.ts`.

---

## v6.3.0

* **Interactive C4 Architecture Tab:** `specloom export --format html` now includes a dedicated **Architecture** tab (`Overview | Architecture | How it works`, deep-linkable via `#architecture`) rendering offline Mermaid C4 component diagrams at both `Physical (PCOMP)` and `Logical (LCOMP)` levels.
* **Hover Executive Tooltips & Sticky Deep-Dive Panel:** Hovering any component box or external actor displays an executive summary tooltip; clicking highlights direct neighbors/edges and populates a sticky engineering deep-dive side panel with runtime stack, interfaces/ports, logical functions (inherited from realized `lcomp_*` at `PCOMP`), code paths, clickable dependency jumps, `Read full spec`, and `Show in Traceability`.
* **Mouse Pan/Zoom & Generic Workspace Support:** Smooth 2D click-and-drag canvas panning, cursor-anchored mouse-wheel zoom, `Center / Fit`, `100%`, `Left → Right` / `Top → Bottom`, `BCE Role` / `Build Wave` grouping, `Mermaid source`, and `Download SVG`. Works generically across single, multi-node, or unhosted workspaces with sequence-derived actor-to-interface links.
* **Non-Breaking Upgrade from v6.2.0:** Zero breaking changes to `.specloom/` specs, schemas, or CLI/MCP commands; simply run `specloom export --format html` to generate the new Architecture view.

---

## v6.2.0

* **Optional `.specloom/progress.yaml`:** Track module implementation (`not_started`, `in_progress`, `implemented`) per `pcomp_*` and automated test verification (`not_started`, `in_progress`, `verified`) per `fchain_*`, plus optional 1-line handoff `note` entries without altering `.specloom/01..05/` specs or `agreed_hash`.
* **Topological `depends_on` Waves & Status:** `specloom status --progress` (along with `delivery_progress` in `specloom_status` and a compact summary in default `specloom status`) computes ordered implementation waves from `pcomp.depends_on`, checks on-disk `code_paths`/`test_paths` presence, and highlights `blocked_by` dependencies.
* **Validation & Context Surfacing:** `specloom check` validates `.specloom/progress.yaml` against `schemas/progress.schema.json` (`invalid_progress_file`, `broken_progress_reference`, non-blocking `progress_missing_files`), and `specloom context` appends a `## Delivery Progress` section.
* **Interactive HTML Delivery & Golden-Path Guide:** `specloom export --format html` separates **Implementation** (`pcomp_*`) and **Verification** (`fchain_*`) cards, uses distinct colors for `implemented` vs. `in_progress`, renders immutable acceptance/verification criteria cleanly, makes `#delivery` wave and chain groups collapsible, and adds a **How it works** golden-path guide tab.
* **Native IDE Agent Discovery & Project Overview:** `specloom init` and `specloom upgrade` scaffold bundled skills into standard `.agents/skills/specloom_*/SKILL.md` directories (refreshing legacy `skills/` if already present) plus a bounded workflow section in root `AGENTS.md` for Cursor, VS Code/Copilot, Codex, Gemini CLI, and Antigravity. Optional `.specloom/overview.md` captures a concise project name, tagline, and scope shown across HTML/Markdown exports and agent `context` packs.
* **Non-Breaking Upgrade from v6.1.0:** Zero breaking changes to `.specloom/` specs or existing CLI/MCP contracts; run `specloom upgrade` in a workspace to add `schemas/progress.schema.json`, `.agents/skills/specloom_*`, and `AGENTS.md`.

---

## v6.1.0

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

## v6.0.0 — What Changed in SpecLoom v6 & Why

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
