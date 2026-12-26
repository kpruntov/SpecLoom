---
id: fchain_002
type: functional_chain
title: Retry Failures With Backoff and Replay Dead Letters
status: agreed
agreed_hash: 9ba3cf70c25c1645ce8ce8ddef19f3f8dfc346d959ae1046cb334b93c9ceba18
refinement_stage: physical_refined
realizes:
  - sc_002
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
physical_components:
  - pcomp_001
  - pcomp_002
  - pcomp_003
test_paths:
  - tests/fchain_002_retry_dlq.test.ts
tags:
  - retries
  - dlq
---

## Flow Objective & Trigger
Starts when a target rejects outgoing deliveries. Retries with exponential backoff, moves exhausted jobs to DLQ, and guards replay.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant ops_engineer
    participant pcomp_001 as pcomp_001_gateway
    participant pcomp_002 as pcomp_002_orchestrator
    participant pcomp_003 as pcomp_003_store
    participant webhook_target
    ops_engineer->>pcomp_001: replay_dead_letter
    pcomp_001->>pcomp_002: replay_job
    pcomp_002->>pcomp_003: list_dead_letters
    pcomp_003-->>pcomp_002: dead_letter_job
    pcomp_002->>pcomp_003: save_job
    pcomp_003-->>pcomp_002: updated_job
    pcomp_002-->>pcomp_001: replay_result
    pcomp_001->>webhook_target: deliver_http_payload
    webhook_target-->>pcomp_001: delivery_ack
    pcomp_001-->>ops_engineer: replay_response
```

## Verification Criteria
- [ ] Transient errors trigger exponential backoff delays before succeeding.
- [ ] Exhausted retry attempts move the job into `dead_letter` status.
- [ ] Dead-letter replay re-delivers jobs while `delivered` jobs reject replay.
