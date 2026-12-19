---
id: sc_005
type: system_capability
title: Track Functional Chain Refinement and Roll Up Test Verification Readiness
status: agreed
agreed_hash: d593402484deb44fe555b9538b95c85957e1dd1732ec04f8e2e2ea926089b678
realizes:
  - oc_003
  - oc_001
system_actors:
  - human_operator
  - ai_coding_agent
  - ci_runner
system_functions:
  - track_chain_refinement_lifecycle
  - map_chains_to_native_test_paths
  - execute_or_ingest_native_test_verification
  - rollup_mission_acceptance_readiness
  - compute_delivery_progress_and_waves
quality_attributes:
  - continuous_dev_verification
  - clear_mission_rollup
constraints:
  - no_separate_verification_phase
  - no_static_task_artifacts
  - native_test_runner_integration
tags:
  - functional_chain
  - verification
  - tdd
---

## System Purpose & Boundary
Supports two-stage maturation of `functional_chain` vertical slices (drafted over logical boundaries and refined over physical boundaries) and rolls up native automated test results to parent system and operational capabilities during development.

## External Interactions
- Architect or AI agent records a functional chain as a logical draft first, then refines it with physical interactions, verification criteria, and mapped `test_paths`.
- Developer, AI agent, or CI runner runs or records native automated tests for the chain; the system rolls up verification readiness per `sc_*` and `oc_*` alongside each operational capability's `## Mission Acceptance Checks`.
- Operator or AI agent runs `status --progress` to inspect topological `pcomp.depends_on` build waves, `ready_parallel_pcomps` (unblocked modules with copy-ready `specloom context <id> --format md` commands), `code_paths`/`test_paths` presence, and optional `.specloom/progress.yaml` delivery state.
- Operator or CI runner optionally passes `--junit <path>` to `status` or `export` to ingest JUnit XML test results and surface real pass/fail/skipped/not_run status per functional chain alongside file presence.

## Business Rules & Constraints
- Verification happens inside development through the repository's native test runner; there is no separate post-hoc verification phase or parallel test-script artifact type.
- Functional chains act as the executable vertical work slices, eliminating permanent static `TASK` artifacts from the specification graph.
- A chain is only considered verification-ready once physically refined and linked to existing automated test paths or commands.
- Optional `.specloom/progress.yaml` tracks implementation state (`not_started`, `in_progress`, `implemented`) per `pcomp_*` and automated test verification state (`not_started`, `in_progress`, `verified`) per `fchain_*`, plus an optional `note`, without touching agreed spec files or breaking `agreed_hash`.
- Readiness rollups label file-presence counts as `"chains with test files"` to distinguish existing files from the `verified` stage, and `check` emits `missing_test_file` advisories only for `verified` chains so pre-implementation `physical_refined` chains do not flood `check` while `status` still reports missing test paths.
- A `physical_refined` or `verified` chain may keep both a logical (`%% level: logical`) and physical (`%% level: physical`) sequence diagram together; single-sequence chains remain valid for simple flows.
- Operational capabilities whose `operational_activities` are fully covered by `external_realizations` are flagged `external_only` in readiness rollups and excluded from `uncovered_operational_capability` gaps; structured `open_decisions` appear in `status` (grouped by owner with `--decisions`).

## System Acceptance Criteria
- [ ] Functional chains support explicit maturation from logical draft to physical refinement without breaking validation during early architecture design.
- [ ] Each physically refined chain maps directly to native automated test paths and verification criteria checked during development.
- [ ] `status` and `status --progress` aggregate chain readiness, topological `depends_on` waves, file presence, and optional `.specloom/progress.yaml` state and notes.
- [ ] Status and export rollups display `"chains with test files"` wording, and `check` emits `missing_test_file` advisories only for `verified` chains.
- [ ] Operational capabilities fully covered by `external_realizations` suppress `uncovered_operational_capability` and appear as `external_only` in readiness rollups, and `status` surfaces unresolved `open_decisions` grouped by owner alongside a resolved decision log when `resolution` is present.
- [ ] Passing optional `--junit <path>` parses JUnit XML test reports without extra dependencies and surfaces pass/fail/skipped/not_run results per functional chain alongside test-file presence.
