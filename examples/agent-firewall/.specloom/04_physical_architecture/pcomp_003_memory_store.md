---
id: pcomp_003
type: physical_component
title: In-Memory Session Store
status: agreed
agreed_hash: 952cccfcccf26367683b5e6c60133b28b53c0639c12e72d17be77e1f62a45445
pcomp_type: behavioral
component_role: storage
realizes:
  - lcomp_003
runtime_stack:
  - node_esm_20
  - typescript_5
code_paths:
  - src/session_store.ts
interfaces:
  - get_session_usage
  - record_decision
tags:
  - storage
  - memory
---

## Physical Boundary & Runtime
Stores per-session spend totals and audit log entries inside Node.js process memory.

## Concrete Interfaces & Contracts
Exports `create_session_store` providing `get_session_usage` and `record_decision`.

## Key Technical Decisions
Uses a `Map` keyed by `session_id` to keep examples zero-DB and fast to run.

## Deployment & Code Mapping
Owns `src/session_store.ts`.
