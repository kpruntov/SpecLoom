---
id: pcomp_004
type: physical_component
title: Validation and Handshake Controller
status: agreed
agreed_hash: 1ba92af9782908f57d51095134e0838345d0efdf12b4e999bc88d354826c6cc4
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
Exposes `init_workspace`, `upgrade_workspace`, `parse_all_artifacts`, `validate_workspace`, `lint_workspace`, `load_progress_file`, `compute_canonical_hash`, and `handshake_artifacts` to peer controllers and external adapters. `init_workspace` and `upgrade_workspace` accept optional `{ harness?: harness_target[] }` and auto-detect `.claude/` or `.cursor/` folders. They scaffold or refresh `.specloom/overview.md` (init only), `schemas/`, `.agents/skills/specloom_*/SKILL.md`, `AGENTS.md`, `.github/agents/specloom.agent.md`, plus thin slash-command wrappers (`specloom-draft`, `specloom-slice`, `specloom-impact`), `.cursor/rules/specloom.mdc`, and `.github/prompts/`. `handshake_artifacts` validates `--phase` against exact folder names, artifact types, or short aliases (`oc`, `sc`, `lcomp`, `pcomp`, `fchain`) and supports `dry_run`. `load_progress_file()` reads optional `.specloom/progress.yaml`. `validate_workspace` validates schemas, `progress.yaml`, every `sequenceDiagram` block, `external_systems` actors, effective `pcomp` BCE roles, architectural advisories, and optional `lint_workspace` checks (including `context_budget_exceeded` above `8000` tokens). It also accepts optional `junit_results` and `junit_summary` computed by `pcomp_007` (keeping `pcomp_004` acyclic), emitting `junit_failed` or `junit_not_run` advisories by default and failing under `strict: true`.

## Key Technical Decisions
Uses `yaml` for frontmatter parsing and `ajv/dist/2020` to validate directly against `schemas/*.schema.json`. Uses `node:crypto` SHA-256 on normalized content excluding `status` and `agreed_hash`.

## Deployment & Code Mapping
Owns `src/controllers/validation_controller.ts`, `src/domain/parser.ts`, and `src/domain/hasher.ts`. Packaged inside `pcomp_009`.
