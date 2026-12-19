---
id: pcomp_002
type: physical_component
title: Stateless MCP Tool Server
status: agreed
agreed_hash: d66b15df64952fba443ae382e48d39b74f85eafd51e2a29fe780f88560a32923
pcomp_type: behavioral
component_role: interface
realizes:
  - lcomp_001
runtime_stack:
  - node_esm_20
  - typescript_5
  - mcp_sdk_stdio
code_paths:
  - src/interfaces/mcp_server.ts
interfaces:
  - specloom_init
  - specloom_status
  - specloom_check
  - specloom_context
  - specloom_impact
  - specloom_handshake
  - specloom_export
  - specloom_onboard
  - specloom_upgrade
depends_on:
  - pcomp_004
  - pcomp_005
  - pcomp_006
  - pcomp_007
  - pcomp_008
tags:
  - mcp
  - interface
  - stateless
---

## Physical Boundary & Runtime
Runs as a stateless Model Context Protocol server over stdio inside Node.js ESM. Translates AI tool requests directly into controller calls.

## Concrete Interfaces & Contracts
Exposes nine stateless tools (`specloom_init`, `specloom_status`, `specloom_check`, `specloom_context`, `specloom_impact`, `specloom_handshake`, `specloom_export`, `specloom_onboard`, `specloom_upgrade`) with typed JSON schemas. `specloom_handshake` accepts `dry_run`, `specloom_context` accepts `slice` and attaches optional `progress` metadata, `specloom_check` accepts `lint` and returns `advisories` and `lint_warnings`, `specloom_impact` accepts `id`, or `files` / `changed` / `base` for reverse changed-file impact, `specloom_export` accepts `format` (`md|html|json|all`, default `md`), `out`, `json_out`, `split_vendor` (boolean, default `false` for standalone HTML), and optional `junit_path`, and `specloom_status` accepts optional `junit_path` and includes stale agreed downstream children, `open_decisions`, `external_only` readiness flags, and `delivery_progress` (waves and `.specloom/progress.yaml` states/notes).

## Key Technical Decisions
Uses `@modelcontextprotocol/sdk` over stdio with zero session state or lock files. Omits monolithic prompt templates because portable `skills/*/SKILL.md` files steer AI agents.

## Deployment & Code Mapping
Owns `src/interfaces/mcp_server.ts`. Exposed via `specloom-mcp` and `loom-server` binaries inside `pcomp_009`.
