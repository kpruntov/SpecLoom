---
id: pcomp_001
type: physical_component
title: CLI Adapter
status: agreed
agreed_hash: c444b096969f891ace617c143ca07e5a20646b3a8ea67ce33902b81d6716836f
pcomp_type: behavioral
component_role: interface
realizes:
  - lcomp_001
runtime_stack:
  - node_esm_20
  - typescript_5
  - commander_cli
code_paths:
  - src/interfaces/cli.ts
  - src/interfaces/formatters.ts
interfaces:
  - cli_init
  - cli_status
  - cli_check
  - cli_context
  - cli_impact
  - cli_handshake
  - cli_export
  - cli_onboard
  - cli_upgrade
depends_on:
  - pcomp_004
  - pcomp_005
  - pcomp_006
  - pcomp_007
  - pcomp_008
tags:
  - cli
  - interface
---

## Physical Boundary & Runtime
Runs as the command-line entrypoint inside Node.js ESM. Parses operator arguments, invokes controller services, and formats deterministic text or JSON outputs.

## Concrete Interfaces & Contracts
Exposes commands `init`, `status`, `check`, `context`, `impact`, `handshake`, `export`, `onboard`, and `upgrade` under a unified `SpecLoom` CLI description. Accepts `--json` for structured output and returns deterministic exit codes (`0` pass, `1` error).
- `handshake` supports `--dry-run`, `--yes`, exact `--phase` values documented in `--help`, and interactive confirmation when matching multiple artifacts on a TTY.
- `context <id>` accepts `--slice <fchain_id>` to scope attached chain tests and verification criteria.
- `check` supports `--lint` (documented in `--help` as advisory STE sentence length, criteria count, and `.specloom/terms.yaml` glossary lint) and formats architectural advisories and lint warnings.
- `status` formats `"chains with test files"` counts, lists agreed downstream children whose upstream parent is `modified`, supports `--decisions` to group structured `open_decisions` by owner, displays `external_only` operational capabilities cleanly, supports `--progress` to print topological `depends_on` waves, file presence, `blocked_by`, and `.specloom/progress.yaml` states/notes (with compact progress shown in default `status`), and accepts `--junit <path>` to display real test pass/fail results.
- `impact [id]` supports artifact-ID blast radius as well as reverse impact via `--files <paths...>` or `--changed [base]` (git status and optional base-ref diff).
- `export` accepts `--format md|html|json|all` (default `md`), `--out <path>`, `--json-out <path>`, `--split-vendor` (writes sibling `vendor/` instead of standalone single-file HTML), and `--junit <path>`.

## Key Technical Decisions
Uses `commander` for predictable option parsing and help text. Provides `specloom` as the primary binary and keeps `loom` as a backwards-compatible alias.

## Deployment & Code Mapping
Owns `src/interfaces/cli.ts` and `src/interfaces/formatters.ts`. Packaged into `dist/interfaces/` inside `pcomp_009`.
