---
name: functional_chains
description: Define and refine Arcadia Functional Chains (fchain_XXX) across logical_draft, physical_refined, and verified stages with strict BCE sequence diagrams and embedded test criteria.
---

# Functional Chains (Behavioral & Executable Spine)

## 1. Purpose (Phase-5 Executable Spine + Optional Early Draft)
Functional Chains capture the end-to-end chronological execution across components that fulfills a `system_capability`. Each chain matures across these lifecycle stages:
1. **`logical_draft` (Phase 3, Optional):** Draft over `logical_components` only on complex or high-risk flows to expose missing functions or illegal coupling early.
2. **`physical_refined` (Phase 5, Mandatory):** Define or refine after Physical Architecture with concrete `physical_components`, runtime boundaries, and `test_paths`.
3. **`verified` (During Development):** Mark verified once automated tests covering `## Verification Criteria` pass in the repository's native test runner.

## 2. Artifact Format & Rules
- **File Path:** `.specloom/05_functional_chains/fchain_XXX_<slug>.md` (one file per chain, `snake_case` filename).
- **Schema Validation:** YAML frontmatter MUST validate against `schemas/functional_chain.schema.json`.
- **Naming Convention:** All identifiers, keys, participant aliases, and `tags` MUST use `snake_case` (`^[a-z][a-z0-9_]*$`).
- **Writing Style (ASD-STE100):** Write all specification prose in Simplified Technical English (ASD-STE100): use short sentences (max 20 words for instructions, 25 words for descriptions), active voice, one idea per sentence, one approved term per concept, and zero ambiguous qualifiers.
- **Required Markdown Sections:**
  - `## Flow Objective & Trigger` — What initiates the chain and what observable result it achieves.
  - `## End-to-End Sequence` — Chronological steps plus a Mermaid `sequenceDiagram`.
  - `## Verification Criteria` — 3–5 concrete, testable `- [ ]` assertions proven by automated tests during development.
- **Mandatory Sequence Diagram Connectivity Rules:**
  - **Actors** (any actor declared in `oc_*.operational_actors`, `sc_*.system_actors`, or `sc_*.external_systems`, plus defaults `human_operator`, `ai_coding_agent`, `ai_orchestrator`, `ci_runner`) may interact ONLY with **Interfaces** (`component_role: interface`).
  - **Interfaces** may interact ONLY with **Actors** and **Controllers** (`component_role: controller`).
  - **Controllers** may interact ONLY with themselves (other Controllers), **Interfaces**, and **Storages** (`component_role: storage`).
  - **Storages** may interact ONLY with **Controllers**.
  - **Effective Physical Roles:** A `pcomp_*`'s effective BCE roles are the union of `component_role` values of all `lcomp_*` in its `realizes` (falling back to its own `component_role` only when `realizes` is empty). An edge is legal if any pair of roles from source and destination satisfies BCE connectivity.
- **Stage & Dual-Sequence Guardrails:**
  - `logical_draft` in Phase 3 is **optional**; when used, keep participants at the logical level (`lcomp_*`) and omit `physical_components` / `test_paths` until Phase 5.
  - `physical_refined` in Phase 5 is **mandatory**; bind `physical_components` and `test_paths` so each chain serves directly as a self-contained implementation and verification slice.
  - A `physical_refined` or `verified` chain can keep **both** a logical sequence (`%% level: logical` as the first line inside `sequenceDiagram`) and a physical sequence (`%% level: physical`) together in `## End-to-End Sequence` so logical intent and module mapping stay traceable side by side. Single-block physical sequences remain valid for simple flows. Never mix `lcomp_*` and `pcomp_*` inside the same `sequenceDiagram` block.
  - **Advisory Alignment:** Cross-component `->>` request labels should match a `logical_function` on the receiving `lcomp_*` or an `interface` on the receiving `pcomp_*`. When both logical and physical blocks exist, logical edges should map inside one module or to a corresponding physical edge, and `exchanges_with` declarations should stay symmetric.
- **Verification Progress:** Track automated test status in `.specloom/progress.yaml` (`not_started | in_progress | verified`); set back to `in_progress` when underlying modules or chain specs change until tests pass again. Pass CI or test-runner JUnit XML reports via `specloom status --junit <path>` or `specloom export --junit <path>` to match `test_paths` against live pass/fail counts.

## 3. Minimal Example

````markdown
---
id: fchain_001
type: functional_chain
title: Initialize and Validate Workspace Specifications
status: draft
agreed_hash: null
refinement_stage: logical_draft
realizes:
  - sc_001
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
tags:
  - workspace
  - validation
---

## Flow Objective & Trigger
Triggered when an operator or agent checks a workspace; validates all specification documents and reports errors or advisory coverage gaps.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant human_operator
    participant lcomp_001 as lcomp_001_gateway
    participant lcomp_003 as lcomp_003_validator
    participant lcomp_002 as lcomp_002_store
    human_operator->>lcomp_001: invoke_check_request
    lcomp_001->>lcomp_003: validate_workspace
    lcomp_003->>lcomp_002: read_specification_documents
    lcomp_002-->>lcomp_003: specification_documents
    lcomp_003-->>lcomp_001: validation_report
    lcomp_001-->>human_operator: formatted_check_output
```

## Verification Criteria
- [ ] Valid specification files pass schema and reference checks with zero hard errors.
- [ ] Malformed YAML frontmatter or broken reference IDs fail with file-level diagnostics.
- [ ] Unlinked capabilities emit advisory coverage warnings without failing default checks.
````
