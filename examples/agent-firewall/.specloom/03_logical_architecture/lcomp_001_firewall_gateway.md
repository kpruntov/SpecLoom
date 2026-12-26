---
id: lcomp_001
type: logical_component
title: Firewall Gateway Boundary
status: agreed
agreed_hash: 083417cbcd1962c55d113a149a70c3bb1be908a2de8c9d8fed34250f13d3da59
component_role: interface
realizes:
  - sc_001
  - sc_002
logical_functions:
  - accept_tool_request
  - dispatch_provider_call
  - return_session_audit
logical_interfaces:
  - tool_request_port
  - provider_egress_port
exchanges_with:
  - lcomp_002
tags:
  - gateway
  - interface
---

## Logical Responsibility & Boundary
Owns all external interactions between callers, the provider, and internal firewall evaluation logic.

## Allocated Logical Functions
- `accept_tool_request`: Accepts incoming tool requests and delegates policy checks.
- `dispatch_provider_call`: Calls the external provider only after approval.
- `return_session_audit`: Returns recorded audit entries to platform engineers.

## Logical Exchanges & Domain Concepts
Exposes `tool_request_port` and `provider_egress_port`. Exchanges typed evaluation decisions with `lcomp_002`.

## Design Rationale & Cohesion
Keeps external transport separate from deterministic policy rules so tests run without network I/O.
