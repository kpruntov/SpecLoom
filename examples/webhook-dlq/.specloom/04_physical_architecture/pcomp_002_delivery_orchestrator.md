---
id: pcomp_002
type: physical_component
title: Delivery Orchestrator Module
status: agreed
agreed_hash: 1d45e8b8aad1eaaf6c9737d69410fc5e4f2a902456a27410becc74c8dc27fba6
pcomp_type: behavioral
component_role: controller
realizes:
  - lcomp_002
runtime_stack:
  - node_esm_20
  - typescript_5
  - node_crypto
code_paths:
  - src/orchestrator.ts
interfaces:
  - process_delivery
  - replay_job
depends_on:
  - pcomp_003
tags:
  - orchestrator
  - controller
---

## Physical Boundary & Runtime
Implements HMAC-SHA256 signing, idempotency deduplication, exponential backoff retries, and dead-letter replay guards.

## Concrete Interfaces & Contracts
Exports `sign_payload`, `process_delivery`, and `replay_job`.

## Key Technical Decisions
Uses Node.js built-in `node:crypto` for HMAC-SHA256 with zero external packages.

## Deployment & Code Mapping
Owns `src/orchestrator.ts`.
