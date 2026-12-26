---
id: pcomp_003
type: physical_component
title: In-Memory Delivery Store
status: agreed
agreed_hash: a8220b6788ef745c8e20734d2636a6ae95b98f0a49160ad91f6f53e2c6db00c1
pcomp_type: behavioral
component_role: storage
realizes:
  - lcomp_003
runtime_stack:
  - node_esm_20
  - typescript_5
code_paths:
  - src/store.ts
interfaces:
  - find_by_idempotency_key
  - save_job
  - list_dead_letters
tags:
  - storage
  - memory
---

## Physical Boundary & Runtime
Keeps webhook job records and idempotency indexes in process memory.

## Concrete Interfaces & Contracts
Exports `create_delivery_store` with `find_by_idempotency_key`, `find_by_id`, `save_job`, and `list_dead_letters`.

## Key Technical Decisions
Uses two `Map` indexes so lookups stay constant-time with zero DB setup.

## Deployment & Code Mapping
Owns `src/store.ts`.
