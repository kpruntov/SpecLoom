---
id: pcomp_004
type: physical_component
title: Validation and Handshake Controller
status: agreed
agreed_hash: 1574e000c360a5ef6c6ca335040f6ce00e3ceec938f70e125361c37898248020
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
  - load_progress_file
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
Exposes `init_workspace`, `upgrade_workspace`, `parse_all_artifacts`, `validate_workspace`, `lint_workspace`, `load_progress_file`, `compute_canonical_hash`, and `handshake_artifacts` to peer controllers and external adapters. `init_workspace` scaffolds `.specloom/overview.md`, `schemas/`, `.agents/skills/specloom_*/SKILL.md`, `AGENTS.md`, and `.github/agents/specloom.agent.md`; `upgrade_workspace` refreshes those assets (except `.specloom/overview.md`). `handshake_artifacts` validates `--phase` against exact folder names, artifact types, or short aliases (`oc`, `sc`, `lcomp`, `pcomp`, `fchain`) and supports `dry_run` preview mode without mutating files. `load_progress_file()` reads optional `.specloom/progress.yaml`, and `validate_workspace` validates it against `schemas/progress.schema.json` (`invalid_progress_file`, `broken_progress_reference`, and non-blocking `progress_missing_files`), validates every `sequenceDiagram` block (`%% level: logical` / `%% level: physical`), recognizes optional `external_systems` declared on `system_capability` artifacts as valid external BCE sequence participants, derives effective `pcomp` BCE roles from `realizes`, emits architectural advisories (refinement checks, cross-component request message matching against `logical_functions`/`interfaces`, `exchanges_with` symmetry and logical chain exchanges), and runs optional `lint_workspace` checks when `lint: true` (including non-blocking `context_budget_exceeded` slice size warnings above `8000` estimated tokens).

## Key Technical Decisions
Uses `yaml` for frontmatter parsing and `ajv/dist/2020` to validate directly against `schemas/*.schema.json`. Uses `node:crypto` SHA-256 on normalized content excluding `status` and `agreed_hash`.

## Deployment & Code Mapping
Owns `src/controllers/validation_controller.ts`, `src/domain/parser.ts`, and `src/domain/hasher.ts`. Packaged inside `pcomp_009`.
