---
id: pcomp_006
type: physical_component
title: Context Pack Slicer Controller
status: agreed
agreed_hash: 52ad25a2060f0ad29850b6a678f47d086e5e266cb45d288f31e894a159a47d2a
pcomp_type: behavioral
component_role: controller
realizes:
  - lcomp_005
runtime_stack:
  - node_esm_20
  - typescript_5
code_paths:
  - src/controllers/context_controller.ts
interfaces:
  - assemble_context_pack
  - render_context_pack_markdown
depends_on:
  - pcomp_004
  - pcomp_005
tags:
  - context_pack
  - orchestration
  - controller
---

## Physical Boundary & Runtime
Executes read-only subgraph slicing inside Node.js ESM to build compact, self-contained `context_pack` bundles for single agents and parallel worker subagents.

## Concrete Interfaces & Contracts
Exposes `assemble_context_pack(id, options?)` returning typed JSON slices (`target`, `upstream`, `components`, `code_paths`, `test_paths`, and optional `progress` from `.specloom/progress.yaml`) and `render_context_pack_markdown(pack)`. Supports `{ slice?: string }`, attaches referencing `functional_chain` `test_paths` and `## Verification Criteria` when targeting a `physical_component`, and attaches `progress` (`state`, `note`) on target, related components, and referencing chains when `.specloom/progress.yaml` exists.

## Key Technical Decisions
Limits slice traversal to relevant upstream intent, participating components, and mapped file paths. Keeps slicing purely functional and side-effect-free for zero-contention parallel dispatch.

## Deployment & Code Mapping
Owns `src/controllers/context_controller.ts`. Packaged into `dist/controllers/` inside `pcomp_009`.
