# Methodology, Portable Skills & Orchestration

SpecLoom implements a streamlined five-phase MBSE/Arcadia engineering loop built for human accountability and AI execution speed.

---

## 1. The Five Arcadia Phases & One-Way Traceability

Every artifact lives in `.specloom/` as a single Git-tracked Markdown file with validated YAML frontmatter. Links flow strictly **one way (child → parent)** via `realizes` (plus `logical_components` / `physical_components` on functional chains):

```mermaid
flowchart TD
    OC["01 Operational Capabilities (oc_XXX)\nReal-world actors, missions & Mission Acceptance Checks"]
    SC["02 System Capabilities (sc_XXX)\nBlack-box functions, rules, constraints & acceptance criteria"]
    LCOMP["03 Logical Components (lcomp_XXX)\nTech-agnostic interface / controller / storage boundaries"]
    PCOMP["04 Physical Components (pcomp_XXX)\nConcrete runtimes, modules & disjoint code_paths"]
    FCHAIN["05 Functional Chains (fchain_XXX)\nEnd-to-end sequence, verification criteria & test_paths"]

    SC -->|realizes| OC
    LCOMP -->|realizes| SC
    PCOMP -->|realizes| LCOMP
    FCHAIN -->|realizes| SC
    FCHAIN -->|exercises| LCOMP
    FCHAIN -->|executes via| PCOMP
```

### Design Principles
* **Strict `snake_case`:** All artifact IDs (`oc_001`), frontmatter keys, actor names, function names, and tags use `snake_case`.
* **Project Overview:** Optional `.specloom/overview.md` captures the project name, tagline, and scope summary displayed in exports and visualizations.
* **Actors vs. External Systems:** List human roles and agents in `sc_*.system_actors`, and optional third-party services or APIs in `sc_*.external_systems` so C4 diagrams render them separately.
* **Open Decisions Log:** Record unresolved choices in optional `open_decisions` (`id`, `owner`, `text`). When settled, add `resolution` and optional `resolved_at` instead of deleting the entry.
* **ASD-STE100 Prose:** Skills instruct authors and AI agents to write short, active-voice sentences (one idea per sentence, one term per concept).
* **No Mandatory Code Boilerplate:** Primary spec-to-code mapping lives on `pcomp.code_paths` and `fchain.test_paths`. Optional `@spec <id>` comments in code or tests enrich `specloom impact` when present and never fail validation when absent.

---

## 2. Human Handshakes, Drift & Reverse Impact

1. New or edited artifacts start with `status: draft` and `agreed_hash: null`.
2. Humans review phase summaries and record sign-off via `specloom handshake`. SpecLoom computes a deterministic SHA-256 hash over normalized content (excluding `status` and `agreed_hash`) and writes `status: agreed`.
3. If an agreed artifact changes later, `specloom check` and `specloom status` flag only that item as `modified` (`drift_ids`). Teams inspect `specloom impact <id>` and re-handshake only the affected delta.
4. When source files change first, run `specloom impact --changed` (or `specloom impact --files <paths...>`) to map git diffs back to affected `pcomp_*`, `fchain_*`, `lcomp_*`, `sc_*`, and `oc_*` specs and `test_paths`.

---

## 3. Sequence Diagram Connectivity Rules (BCE)

Every `functional_chain` includes a Mermaid `sequenceDiagram` verified automatically by `specloom check`:

* **Actors** (any actor declared in `oc_*.operational_actors`, `sc_*.system_actors`, or `sc_*.external_systems`, plus defaults `human_operator`, `ai_coding_agent`, `ai_orchestrator`, `ci_runner`) interact **only** with **Interfaces** (`component_role: interface`).
* **Interfaces** interact **only** with **Actors** and **Controllers** (`component_role: controller`).
* **Controllers** interact **only** with themselves (other Controllers), **Interfaces**, and **Storages** (`component_role: storage`).
* **Storages** interact **only** with **Controllers**.
* **Effective Physical Roles:** A `pcomp_*`'s effective BCE roles are the union of `component_role` values from every `lcomp_*` in its `realizes` list (falling back to its own `component_role` only when `realizes` is empty).

### Dual-Level Functional Chains (Optional Early Draft)
* **`logical_draft` (Phase 3, Optional):** On large or complex multi-service projects, draft chains early over `lcomp_*` to catch missing logic or illegal coupling before choosing libraries.
* **`physical_refined` (Phase 5, Mandatory):** Bind concrete `pcomp_*`, non-empty sequence edges, and `test_paths` so each chain serves directly as an executable vertical slice. Chains may keep both `%% level: logical` and `%% level: physical` sequence blocks side by side.
* **`verified` (Development):** Mark verified once automated tests covering `## Verification Criteria` pass in the repository's native test runner.

---

## 4. Embedded Verification, Delivery Progress & Stakeholder Exports

Instead of a separate manual verification phase:
1. Developers and AI agents track coarse delivery state directly in optional `.specloom/progress.yaml`: `pcomp_*` (`not_started | in_progress | implemented`) and `fchain_*` (`not_started | in_progress | verified`), plus an optional note.
2. Developers and AI agents write and run native automated tests mapped via `fchain.test_paths`. Pass JUnit XML test output via `specloom status --junit <path>` or `specloom export --junit <path>` to match live pass/fail counts to chains with zero extra dependencies.
3. `specloom status` and `specloom export` roll up chain test readiness under each parent `sc_*` and `oc_*`. Human owners review rolled-up chain readiness alongside each `oc_*`'s `## Mission Acceptance Checks` to validate that the software fulfills its real-world mission.
4. `specloom export --format html` generates a single standalone offline HTML overview with interactive **Traceability**, **Architecture C4** (with hover tooltips, deep-dive panel, pan/zoom, and `Trace flow` chain walkthrough), **Delivery**, **Decisions** (open and resolved log), and **How It Works** tabs.

---

## 5. Native Agent Discovery, Portable Skills & Parallel Orchestration

`specloom init` scaffolds (and `specloom upgrade` refreshes) three native discovery surfaces:
* **`AGENTS.md`** — Bounded always-on workflow block read by VS Code / GitHub Copilot, Cursor, Codex, Antigravity, and other compatible agents.
* **`.agents/skills/specloom_*/SKILL.md`** — Six portable phase and orchestration skills loaded on demand:
  * `.agents/skills/specloom_operational_capabilities/SKILL.md`
  * `.agents/skills/specloom_system_capabilities/SKILL.md`
  * `.agents/skills/specloom_logical_architecture/SKILL.md`
  * `.agents/skills/specloom_physical_architecture/SKILL.md`
  * `.agents/skills/specloom_functional_chains/SKILL.md`
  * `.agents/skills/specloom_orchestrator/SKILL.md`
* **`.github/agents/specloom.agent.md`** — Thin VS Code / GitHub Copilot custom agent definition pointing Copilot to `AGENTS.md` and the six skills.

### Orchestration Mode
Because `pcomp_*` components enforce **acyclic `depends_on`** and **strictly disjoint `code_paths`**, an orchestrator can safely parallelize implementation:
1. Run `specloom status --progress` to inspect topological `pcomp.depends_on` waves and copy-ready commands under **"Ready to Build in Parallel"**.
2. Generate a minimal, read-only `context_pack` per worker (`specloom context <id> --format md` or `--format json`). Watch reported `~N tokens` and keep slices under the recommended `8000`-token budget (`specloom check --lint` flags `context_budget_exceeded`).
3. Dispatch each worker in an isolated workspace or git worktree (zero lock files or database contention).
4. Before merging, run `specloom impact --changed` to check affected specs, run mapped native tests (`fchain.test_paths`), optionally pass `--junit <path>` to `specloom status`, run `specloom check`, and update `.specloom/progress.yaml`.
