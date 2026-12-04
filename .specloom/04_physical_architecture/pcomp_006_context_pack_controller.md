---
id: pcomp_006
type: physical_component
title: Context Pack Slicer Controller
status: agreed
agreed_hash: 100d36528c840cf99c522bdf09476e777e34b393b5cfb4792aeb1e1ea847a014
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
Exposes `assemble_context_pack(id, options?)` returning typed JSON slices (`target`, `upstream`, `components`, `code_paths`, `test_paths`) and `render_context_pack_markdown(pack)`. Supports `{ slice?: string }` and attaches referencing `functional_chain` `test_paths` and `## Verification Criteria` when targeting a `physical_component`.

## Key Technical Decisions
Limits slice traversal to relevant upstream intent, participating components, and mapped file paths. Keeps slicing purely functional and side-effect-free for zero-contention parallel dispatch.

## Deployment & Code Mapping
Owns `src/controllers/context_controller.ts`. Packaged into `dist/controllers/` inside `pcomp_009`.
