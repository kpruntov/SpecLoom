---
id: pcomp_004
type: physical_component
title: Validation and Handshake Controller
status: agreed
agreed_hash: d50aa32d98dc6c1131baa77e673ae1b1d6a43ae7fe2be871a595a690c7b062c1
pcomp_type: behavioral
component_role: controller
realizes:
  - lcomp_003
runtime_stack:
  - node_esm_20
  - typescript_5
  - yaml_parser
  - ajv_2020
  - node_crypto
code_paths:
  - src/controllers/validation_controller.ts
  - src/domain/parser.ts
  - src/domain/hasher.ts
interfaces:
  - init_workspace
  - upgrade_workspace
  - parse_all_artifacts
  - validate_workspace
  - lint_workspace
  - compute_canonical_hash
  - handshake_artifacts
depends_on:
  - pcomp_003
tags:
  - validation
  - handshake
  - controller
---

## Physical Boundary & Runtime
Executes workspace scaffolding, non-destructive asset upgrades, Markdown-YAML parsing, schema and reference validation, canonical SHA-256 hashing, and handshake updates inside Node.js ESM.

## Concrete Interfaces & Contracts
Exposes `init_workspace`, `upgrade_workspace`, `parse_all_artifacts`, `validate_workspace`, `lint_workspace`, `compute_canonical_hash`, and `handshake_artifacts` to peer controllers and external adapters. `handshake_artifacts` validates `--phase` against exact folder names, artifact types, or short aliases (`oc`, `sc`, `lcomp`, `pcomp`, `fchain`) and supports `dry_run` preview mode without mutating files. `validate_workspace` validates every `sequenceDiagram` block (`%% level: logical` / `%% level: physical`), derives effective `pcomp` BCE roles from `realizes`, emits architectural advisories (refinement checks, cross-component request message matching against `logical_functions`/`interfaces`, `exchanges_with` symmetry and logical chain exchanges), and runs optional `lint_workspace` checks when `lint: true`.

## Key Technical Decisions
Uses `yaml` for frontmatter parsing and `ajv/dist/2020` to validate directly against `schemas/*.schema.json`. Uses `node:crypto` SHA-256 on normalized content excluding `status` and `agreed_hash`.

## Deployment & Code Mapping
Owns `src/controllers/validation_controller.ts`, `src/domain/parser.ts`, and `src/domain/hasher.ts`. Packaged inside `pcomp_009`.
