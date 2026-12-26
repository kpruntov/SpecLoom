---
id: pcomp_001
type: physical_component
title: Firewall Gateway Module
status: agreed
agreed_hash: e5c980803850fba1688c94cb9dae7fd42d1c3571c290084894f6f4d71ab9bcf5
pcomp_type: behavioral
component_role: interface
realizes:
  - lcomp_001
runtime_stack:
  - node_esm_20
  - typescript_5
code_paths:
  - src/gateway.ts
interfaces:
  - handle_tool_request
  - get_session_audit
  - forward_to_provider
depends_on:
  - pcomp_002
tags:
  - gateway
  - interface
---

## Physical Boundary & Runtime
Exposes the TypeScript firewall facade that receives agent calls and invokes an injected provider callback.

## Concrete Interfaces & Contracts
Exports `handle_tool_request`, `get_session_audit`, and `forward_to_provider` helper wiring.

## Key Technical Decisions
Accepts the provider caller as an injected function so unit tests stay deterministic and offline.

## Deployment & Code Mapping
Owns `src/gateway.ts`.
