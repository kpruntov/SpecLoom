---
id: fchain_001
type: functional_chain
title: Sign Outgoing Webhook and Deduplicate Repeats
status: agreed
agreed_hash: 607c4c09ecb51c7cc3adf7e2105596914b72160ef7998627d2020df850e79335
refinement_stage: physical_refined
realizes:
  - sc_001
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
physical_components:
  - pcomp_001
  - pcomp_002
  - pcomp_003
test_paths:
  - tests/fchain_001_delivery.test.ts
tags:
  - signing
  - idempotency
---

## Flow Objective & Trigger
Starts when a calling service submits a webhook event. Signs the payload, skips duplicates, and delivers new events once.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant calling_service
    participant pcomp_001 as pcomp_001_gateway
    participant pcomp_002 as pcomp_002_orchestrator
    participant pcomp_003 as pcomp_003_store
    participant webhook_target
    calling_service->>pcomp_001: submit_event
    pcomp_001->>pcomp_002: process_delivery
    pcomp_002->>pcomp_003: find_by_idempotency_key
    pcomp_003-->>pcomp_002: existing_job_or_null
    pcomp_002->>pcomp_003: save_job
    pcomp_003-->>pcomp_002: saved_job
    pcomp_002-->>pcomp_001: signed_delivery_result
    pcomp_001->>webhook_target: deliver_http_payload
    webhook_target-->>pcomp_001: delivery_ack
    pcomp_001-->>calling_service: delivery_response
```

## Verification Criteria
- [ ] New events send a valid HMAC-SHA256 signature header to `webhook_target`.
- [ ] Successful delivery records status `delivered` and attempt count `1`.
- [ ] Duplicate idempotency keys return the existing job without resending.
