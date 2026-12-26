---
id: lcomp_002
type: logical_component
title: Delivery Orchestrator
status: agreed
agreed_hash: 286d30c055ca08f196c42b78ecb87ae461228920101b371d410a05d12698f0a7
component_role: controller
realizes:
  - sc_001
  - sc_002
logical_functions:
  - compute_hmac_signature
  - enforce_idempotency
  - run_backoff_retries
  - guard_dlq_replay
logical_interfaces:
  - delivery_orchestration_port
exchanges_with:
  - lcomp_001
  - lcomp_003
tags:
  - orchestrator
  - controller
---

## Logical Responsibility & Boundary
Coordinates payload signing, duplicate checks, exponential backoff retries, dead-letter transitions, and replay guards.

## Allocated Logical Functions
- `compute_hmac_signature`: Signs serialized payloads deterministically.
- `enforce_idempotency`: Returns stored jobs when duplicate keys arrive.
- `run_backoff_retries`: Retries failures with doubling delays up to `max_attempts`.
- `guard_dlq_replay`: Permits replay only from `dead_letter` status.

## Logical Exchanges & Domain Concepts
Serves `lcomp_001` and persists job transitions through `lcomp_003`.

## Design Rationale & Cohesion
Concentrates state-machine invariants inside one pure, testable controller.
