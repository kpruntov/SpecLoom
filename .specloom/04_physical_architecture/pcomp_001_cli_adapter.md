---
id: pcomp_001
type: physical_component
title: CLI Adapter
status: agreed
agreed_hash: a17236ba431b54f89762a9bf153ea9d96625f6bb28407713068e215f118109ad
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
Exposes commands `init`, `status`, `check`, `context`, `impact`, `handshake`, `export`, `onboard`, and `upgrade`. Accepts `--json` for structured output and returns deterministic exit codes (`0` pass, `1` error).

## Key Technical Decisions
Uses `commander` for predictable option parsing and help text. Provides `specloom` as the primary binary and keeps `loom` as a backwards-compatible alias.

## Deployment & Code Mapping
Owns `src/interfaces/cli.ts` and `src/interfaces/formatters.ts`. Packaged into `dist/interfaces/` inside `pcomp_009`.
