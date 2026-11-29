---
id: pcomp_006
type: physical_component
title: Context Pack Slicer Controller
status: agreed
agreed_hash: c1bcf33fb19cd3850d64141f8c7cd5bda0328ed32acbd1a68ce1c6871b52aad3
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
Exposes `assemble_context_pack(id)` returning typed JSON slices (`target`, `upstream`, `components`, `code_paths`, `test_paths`) and `render_context_pack_markdown(pack)`.

## Key Technical Decisions
Limits slice traversal to relevant upstream intent, participating components, and mapped file paths. Keeps slicing purely functional and side-effect-free for zero-contention parallel dispatch.

## Deployment & Code Mapping
Owns `src/controllers/context_controller.ts`. Packaged into `dist/controllers/` inside `pcomp_009`.
