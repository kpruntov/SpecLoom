---
id: lcomp_003
type: logical_component
title: Delivery Job Store
status: agreed
agreed_hash: 6a63f62e629a0325d94a8b92d3388a6061e40dd515db06fb23cd70f4533be847
component_role: storage
realizes:
  - sc_001
  - sc_002
logical_functions:
  - lookup_idempotency_key
  - persist_delivery_job
  - query_dead_letter_jobs
logical_interfaces:
  - job_storage_port
exchanges_with:
  - lcomp_002
tags:
  - storage
  - dlq
---

## Logical Responsibility & Boundary
Stores webhook jobs indexed by job ID and idempotency key, plus dead-letter queries.

## Allocated Logical Functions
- `lookup_idempotency_key`: Finds an existing job by idempotency key.
- `persist_delivery_job`: Saves job state, attempts, delays, and errors.
- `query_dead_letter_jobs`: Returns all jobs currently in `dead_letter`.

## Logical Exchanges & Domain Concepts
Accepts read and write requests strictly from `lcomp_002`.

## Design Rationale & Cohesion
Allows swapping the in-memory store for Postgres or Redis without touching retry rules.
