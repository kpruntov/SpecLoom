---
id: sc_008
type: system_capability
title: Scaffold Incremental Specification Slices for Existing Codebases
status: agreed
agreed_hash: 24f91d0b6a1ffece9feb60724b26d316713fbc5ebd929b5a906ce0e5989f3d0c
realizes:
  - oc_006
  - oc_002
system_actors:
  - human_operator
  - ai_coding_agent
system_functions:
  - inspect_target_code_paths
  - scaffold_incremental_slice_templates
  - scope_coverage_reports_to_modeled_boundaries
quality_attributes:
  - low_onboarding_friction
  - non_blocking_partial_coverage
constraints:
  - no_full_legacy_reverse_engineering_requirement
  - human_reviewed_slice_baseline
tags:
  - brownfield
  - onboarding
  - incremental_adoption
---

## System Purpose & Boundary
Enables pragmatic brownfield onboarding by inspecting only targeted code directories or files to seed draft specification slice templates, without attempting unreliable full-repo reverse-engineering or blocking on unmodeled legacy modules.

## External Interactions
- Operator or AI agent specifies target source/test paths in an existing repository; the system summarizes discovered files and symbols, infers `runtime_stack` from root manifests/extensions and `component_role` from path conventions, and scaffolds draft slice artifacts pre-populated with those `code_paths`, `test_paths`, `runtime_stack`, and role for human refinement.

## Business Rules & Constraints
- The system never claims full automated semantic reverse-engineering of legacy business intent; human review and handshake remain mandatory before marking a slice `agreed`.
- Partial coverage across an existing codebase is expected and never causes default validation failures on untouched legacy files.

## System Acceptance Criteria
- [ ] Onboarding a targeted path in an existing repository detects `runtime_stack` and infers `component_role`, scaffolding draft slice files referencing the discovered `code_paths` and `test_paths` without modifying source files.
- [ ] Validation passes on a partially modeled brownfield repository while reporting unmodeled boundaries only as advisory insights.
- [ ] Impact and context queries work immediately on the newly baselined slice.
