---
id: sc_005
type: system_capability
title: Track Functional Chain Refinement and Roll Up Test Verification Readiness
status: agreed
agreed_hash: 12fc4bd7866f3f63a7fe8e01c57d855603475503754958842e960b90b5b64e24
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

## Business Rules & Constraints
- Verification happens inside development through the repository's native test runner; there is no separate post-hoc verification phase or parallel test-script artifact type.
- Functional chains act as the executable vertical work slices, eliminating permanent static `TASK` artifacts from the specification graph.
- A chain is only considered verification-ready once physically refined and linked to existing automated test paths or commands.
- Readiness rollups label file-presence counts as `"chains with test files"` to distinguish existing files from the `verified` stage, and `check` emits `missing_test_file` advisories only for `verified` chains so pre-implementation `physical_refined` chains do not flood `check` while `status` still reports missing test paths.
- A `physical_refined` or `verified` chain may keep both a logical (`%% level: logical`) and physical (`%% level: physical`) sequence diagram together; single-sequence chains remain valid for simple flows.
- Operational capabilities whose `operational_activities` are fully covered by `external_realizations` are flagged `external_only` in readiness rollups and excluded from `uncovered_operational_capability` gaps; structured `open_decisions` appear in `status` (grouped by owner with `--decisions`).

## System Acceptance Criteria
- [ ] Functional chains support explicit maturation from logical draft to physical refinement without breaking validation during early architecture design.
- [ ] Each physically refined chain maps directly to native automated test paths and verification criteria checked during development.
- [ ] Status and acceptance summaries aggregate chain verification readiness under each parent system capability and operational capability.
- [ ] Status and export rollups display `"chains with test files"` wording, and `check` emits `missing_test_file` advisories only for `verified` chains.
- [ ] Operational capabilities fully covered by `external_realizations` suppress `uncovered_operational_capability` and appear as `external_only` in readiness rollups, and `status` surfaces structured `open_decisions` grouped by owner.
