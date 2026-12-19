---
id: pcomp_008
type: physical_component
title: Brownfield Slice Controller
status: agreed
agreed_hash: 50e4125adf07092724487d7e3d3be982747344ed12e921f14f6737ed73640958
pcomp_type: behavioral
component_role: controller
realizes:
  - lcomp_007
runtime_stack:
  - node_esm_20
  - typescript_5
code_paths:
  - src/controllers/brownfield_controller.ts
interfaces:
  - onboard_target_slice
depends_on:
  - pcomp_003
  - pcomp_004
tags:
  - brownfield
  - onboarding
  - controller
---

## Physical Boundary & Runtime
Scans user-specified source and test directories in existing repositories and scaffolds draft specification slices for incremental human review.

## Concrete Interfaces & Contracts
Exposes `onboard_target_slice(target_paths, slice_name)` returning created draft file paths, discovered module/test summaries, `detected_runtime_stack` (from manifests/extensions), and path-inferred `inferred_role`.

## Key Technical Decisions
Avoids heavy AST reverse-engineering or whole-repo scans. Uses lightweight file-tree and export heuristics to seed draft templates pre-populated with discovered `code_paths` and `test_paths`.

## Deployment & Code Mapping
Owns `src/controllers/brownfield_controller.ts`. Packaged into `dist/controllers/` inside `pcomp_009`.
