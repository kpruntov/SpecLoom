# Methodology, Portable Skills & Orchestration

SpecLoom 2.0 implements a streamlined five-phase MBSE/Arcadia engineering loop built for human accountability and AI execution speed.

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
* **ASD-STE100 Prose:** Skills instruct authors and AI agents to write short, active-voice sentences (one idea per sentence, one term per concept).
* **No Mandatory Code Boilerplate:** Primary spec-to-code mapping lives on `pcomp.code_paths` and `fchain.test_paths`. Optional `@spec <id>` comments in code or tests enrich `specloom impact` when present and never fail validation when absent.

---

## 2. Human Handshakes & Delta Drift

1. New or edited artifacts start with `status: draft` and `agreed_hash: null`.
2. Humans review phase summaries and record sign-off via `specloom handshake`. SpecLoom computes a deterministic SHA-256 hash over normalized content (excluding `status` and `agreed_hash`) and writes `status: agreed`.
3. If an agreed artifact changes later, `specloom check` and `specloom status` flag only that item as `modified` (`drift_ids`). Teams inspect `specloom impact <id>` and re-handshake only the affected delta.

---

## 3. Sequence Diagram Connectivity Rules (BCE)

Every `functional_chain` includes a Mermaid `sequenceDiagram` verified automatically by `specloom check`:

* **Actors** (any actor declared in `oc_*.operational_actors` or `sc_*.system_actors`, plus defaults `human_operator`, `ai_coding_agent`, `ai_orchestrator`, `ci_runner`) interact **only** with **Interfaces** (`component_role: interface`).
* **Interfaces** interact **only** with **Actors** and **Controllers** (`component_role: controller`).
* **Controllers** interact **only** with themselves (other Controllers), **Interfaces**, and **Storages** (`component_role: storage`).
* **Storages** interact **only** with **Controllers**.

### Two-Stage Functional Chains (Optional Early Draft)
* **`logical_draft` (Phase 3, Optional):** On large or complex multi-service projects, draft chains early over `lcomp_*` to catch missing logic or illegal coupling before choosing libraries.
* **`physical_refined` (Phase 5, Mandatory):** Bind concrete `pcomp_*`, non-empty sequence edges, and `test_paths` so each chain serves directly as an executable vertical slice.
* **`verified` (Development):** Mark verified once automated tests covering `## Verification Criteria` pass in the repository's native test runner.

---

## 4. Embedded Verification & Mission Acceptance

Instead of a separate manual verification phase:
1. Developers and AI agents write and run native automated tests mapped via `fchain.test_paths` during implementation.
2. `specloom status` and `specloom export` roll up chain test readiness under each parent `sc_*` and `oc_*`.
3. Human owners review rolled-up chain readiness alongside each `oc_*`'s `## Mission Acceptance Checks` to validate that the software fulfills its real-world mission.

---

## 5. Portable Skills & Parallel Orchestration

SpecLoom ships six portable skills under `skills/`:
* `skills/operational_capabilities/SKILL.md`
* `skills/system_capabilities/SKILL.md`
* `skills/logical_architecture/SKILL.md`
* `skills/physical_architecture/SKILL.md`
* `skills/functional_chains/SKILL.md`
* `skills/orchestrator/SKILL.md`

### Orchestration Mode
Because `pcomp_*` components enforce **acyclic `depends_on`** and **strictly disjoint `code_paths`**, an orchestrator can safely parallelize implementation:
1. Order `pcomp_*` into dependency waves (`storage` / shared types before `controller` and `interface` waves).
2. Generate a minimal, read-only `context_pack` per worker (`specloom context <id> --format json`).
3. Dispatch each worker in an isolated workspace or git worktree (zero lock files or database contention).
4. Merge each wave and run the mapped native tests (`fchain.test_paths`) plus `specloom check`.
