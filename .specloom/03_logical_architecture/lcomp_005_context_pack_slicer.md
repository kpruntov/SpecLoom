---
id: lcomp_005
type: logical_component
title: Context Pack Slicer
status: agreed
agreed_hash: d0fb943c3f3dcdb243dfd9d2a14c94c0016fe6607a2fc4b4b10b53a43ba13ef9
component_role: controller
realizes:
  - sc_004
  - sc_006
logical_functions:
  - extract_bounded_target_subgraph
  - assemble_upstream_intent_and_contracts
  - attach_mapped_code_and_test_paths
  - render_deterministic_context_pack
logical_interfaces:
  - context_pack_port
exchanges_with:
  - lcomp_001
  - lcomp_003
  - lcomp_004
tags:
  - controller
  - context_pack
  - orchestration
---

## Logical Responsibility & Boundary
Assembles minimal, self-contained `context_pack` slices around any requested capability, component, or functional chain so isolated single-agent or parallel-worker sessions receive complete relevant boundaries without full-spec noise.

## Allocated Logical Functions
- `extract_bounded_target_subgraph`: Queries the derived graph for the target artifact and its direct architectural neighbors.
- `assemble_upstream_intent_and_contracts`: Collects parent system and operational capabilities, constraints, and interface contracts.
- `attach_mapped_code_and_test_paths`: Includes declared code and test paths relevant to the target slice.
- `render_deterministic_context_pack`: Emits a compact, deterministic bundle in structured or readable form.

## Logical Exchanges & Domain Concepts
Exposes `context_pack_port` to `lcomp_001`; queries graph topology from `lcomp_004` and artifact records from `lcomp_003` strictly read-only.

## Design Rationale & Cohesion
Keeping context slicing isolated as a pure read-only controller guarantees deterministic, zero-contention slices for parallel multi-agent orchestration.
