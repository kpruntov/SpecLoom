---
id: lcomp_007
type: logical_component
title: Brownfield Slice Scaffolder
status: agreed
agreed_hash: 7332ae58108aa447aba242d91f91ae93a1c583bcfa2a6af50960f8a3c72b7ce4
component_role: controller
realizes:
  - sc_008
logical_functions:
  - inspect_targeted_code_boundaries
  - generate_incremental_slice_drafts
  - scope_slice_code_and_test_paths
logical_interfaces:
  - brownfield_onboarding_port
exchanges_with:
  - lcomp_001
  - lcomp_002
  - lcomp_003
tags:
  - controller
  - brownfield
  - onboarding
---

## Logical Responsibility & Boundary
Seeds incremental draft specification slices for targeted areas of existing repositories, enabling partial adoption around active changes without attempting brittle whole-repository reverse-engineering.

## Allocated Logical Functions
- `inspect_targeted_code_boundaries`: Surveys only user-specified directories or files to list modules, exports, and nearby test paths.
- `generate_incremental_slice_drafts`: Produces draft capability, component, and functional chain templates marked for human review.
- `scope_slice_code_and_test_paths`: Populates initial `code_paths` and `test_paths` on the seeded draft slice without altering source code.

## Logical Exchanges & Domain Concepts
Exposes `brownfield_onboarding_port` to `lcomp_001`; reads targeted repository trees and persists draft slice documents via `lcomp_002`, delegating schema validity checks to `lcomp_003`.

## Design Rationale & Cohesion
Isolating brownfield onboarding into a dedicated controller keeps optional heuristics cleanly separated from deterministic validation and core graph logic.
