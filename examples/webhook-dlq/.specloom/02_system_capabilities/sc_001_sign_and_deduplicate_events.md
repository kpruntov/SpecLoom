---
id: sc_001
type: system_capability
title: Sign Outgoing Payloads and Deduplicate by Idempotency Key
status: agreed
agreed_hash: 8b4456511862d9f1d2ab1475a66d6f0d10f775a89d09be7dd818b9fab1c40215
realizes:
  - oc_001
system_actors:
  - calling_service
external_systems:
  - webhook_target
system_functions:
  - sign_webhook_payload
  - deduplicate_idempotency_key
quality_attributes:
  - cryptographic_signing
  - idempotent_delivery
constraints:
  - hmac_sha256_signature_header
tags:
  - signing
  - idempotency
---

## System Purpose & Boundary
Signs outgoing webhook payloads with HMAC-SHA256 and suppresses duplicate requests sharing an existing idempotency key.

## External Interactions
- The calling service submits an event type, target URL, JSON payload, and idempotency key.
- The system sends a signed payload to `webhook_target` and returns the job record.

## Business Rules & Constraints
- Signatures use HMAC-SHA256 over the serialized payload string with the shared secret.
- A duplicate idempotency key returns the stored job without calling `webhook_target`.

## System Acceptance Criteria
- [ ] Outgoing requests include a deterministic HMAC-SHA256 signature header.
- [ ] New idempotency keys deliver exactly once to `webhook_target`.
- [ ] Duplicate idempotency keys return the existing job with `duplicate: true`.
