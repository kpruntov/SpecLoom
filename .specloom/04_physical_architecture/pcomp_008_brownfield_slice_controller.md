---
id: pcomp_008
type: physical_component
title: Brownfield Slice Controller
status: agreed
agreed_hash: ee26fe9873412f7078f7ba7862b8923a3bf3fd7cbd11b2fb0b403edf6ccc87a0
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
Exposes `onboard_target_slice(target_paths, slice_name)` returning created draft file paths and discovered module/test summaries.

## Key Technical Decisions
Avoids heavy AST reverse-engineering or whole-repo scans. Uses lightweight file-tree and export heuristics to seed draft templates pre-populated with discovered `code_paths` and `test_paths`.

## Deployment & Code Mapping
Owns `src/controllers/brownfield_controller.ts`. Packaged into `dist/controllers/` inside `pcomp_009`.
