---
id: lcomp_006
type: logical_component
title: Verification Rollup and Report Engine
status: agreed
agreed_hash: a3ffd0f5703296f19fd2a5cda9fac83537eaa7071a5fa353a3b13e8d2bf7fc31
component_role: controller
realizes:
  - sc_005
  - sc_007
logical_functions:
  - evaluate_chain_refinement_and_test_links
  - rollup_verification_to_mission_acceptance
  - compile_consolidated_stakeholder_report
  - render_embedded_diagrams_and_tables
logical_interfaces:
  - readiness_rollup_port
  - documentation_export_port
exchanges_with:
  - lcomp_001
  - lcomp_002
  - lcomp_003
  - lcomp_004
tags:
  - controller
  - verification
  - reporting
---

## Logical Responsibility & Boundary
Evaluates functional chain maturation and test-path coverage, rolls up verification readiness to parent system and operational capabilities, and compiles consolidated stakeholder documentation and acceptance reports.

## Allocated Logical Functions
- `evaluate_chain_refinement_and_test_links`: Inspects each chain's refinement stage, mapped `test_paths`, and verification state.
- `rollup_verification_to_mission_acceptance`: Aggregates chain verification readiness under each parent system and operational capability alongside `## Mission Acceptance Checks`.
- `compile_consolidated_stakeholder_report`: Organizes all five Arcadia phases into a unified, readable stakeholder report.
- `render_embedded_diagrams_and_tables`: Preserves embedded diagrams and emits handshake, coverage, and acceptance tables.

## Logical Exchanges & Domain Concepts
Exposes `readiness_rollup_port` and `documentation_export_port` to `lcomp_001`; reads parsed artifacts from `lcomp_003`, graph relationships from `lcomp_004`, and verifies test-path presence or writes exported reports via `lcomp_002`.

## Design Rationale & Cohesion
Verification rollup and stakeholder report generation both aggregate the same multi-phase specification tree and acceptance checklists, keeping reporting semantics consistent.
