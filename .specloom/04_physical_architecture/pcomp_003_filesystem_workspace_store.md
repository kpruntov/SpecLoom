---
id: pcomp_003
type: physical_component
title: Filesystem Workspace Store
status: agreed
agreed_hash: 106d8c19a2fbf9ab3618b31416e870907aa1277710eb7bde5cf505de1febafb0
pcomp_type: behavioral
component_role: storage
realizes:
  - lcomp_002
runtime_stack:
  - node_esm_20
  - typescript_5
  - node_fs_promises
code_paths:
  - src/storage/workspace_store.ts
  - src/domain/types.ts
interfaces:
  - read_spec_files
  - write_spec_file
  - load_bundled_schemas
  - load_bundled_skills
  - scan_repo_paths
  - scan_optional_spec_mentions
tags:
  - storage
  - filesystem
---

## Physical Boundary & Runtime
Reads and writes specification files, bundled schemas, portable skills, and repository file trees using Node.js built-in filesystem APIs.

## Concrete Interfaces & Contracts
Exports typed domain models and async storage functions (`read_spec_files`, `write_spec_file`, `load_bundled_schemas`, `load_bundled_skills`, `scan_repo_paths`, `scan_optional_spec_mentions`).

## Key Technical Decisions
Uses direct filesystem reads and writes with zero database files or lock files. Keeps caching out of scope now; an optional `.specloom/.cache/` can plug in here later if scale requires it.

## Deployment & Code Mapping
Owns `src/storage/workspace_store.ts` and `src/domain/types.ts`. Packaged into `dist/storage/` and `dist/domain/` inside `pcomp_009`.
