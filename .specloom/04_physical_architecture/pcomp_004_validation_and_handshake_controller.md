---
id: pcomp_004
type: physical_component
title: Validation and Handshake Controller
status: agreed
agreed_hash: d91f4ce07e2c311e39d2e87b086c16ebff74c5fe9263b2eeb8e6c1d985c9271f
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
Exposes `init_workspace`, `upgrade_workspace`, `parse_all_artifacts`, `validate_workspace`, `compute_canonical_hash`, and `handshake_artifacts` to peer controllers and external adapters.

## Key Technical Decisions
Uses `yaml` for frontmatter parsing and `ajv/dist/2020` to validate directly against `schemas/*.schema.json`. Uses `node:crypto` SHA-256 on normalized content excluding `status` and `agreed_hash`.

## Deployment & Code Mapping
Owns `src/controllers/validation_controller.ts`, `src/domain/parser.ts`, and `src/domain/hasher.ts`. Packaged inside `pcomp_009`.
