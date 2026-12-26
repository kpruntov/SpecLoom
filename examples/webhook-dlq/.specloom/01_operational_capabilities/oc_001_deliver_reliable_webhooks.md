---
id: oc_001
type: operational_capability
title: Deliver Outgoing Webhooks Reliably Without Duplicates
status: agreed
agreed_hash: dece84cd8bb0980989f983d9eb7acdb2691abbdcf59c8bc406abaed94bf51c2e
operational_actors:
  - calling_service
  - ops_engineer
operational_activities:
  - publish_webhook_event
  - replay_dead_letter_jobs
open_decisions:
  - id: dec_dlq_replay_key
    owner: backend_team
    text: Should manual DLQ replay reuse the original idempotency key or generate a new attempt ID?
    resolution: Keep the original idempotency key on the job and increment the attempt counter during replay.
    resolved_at: "2026-12-26"
tags:
  - webhooks
  - reliability
---

## Mission & Context
Calling services emit important events that downstream partners must receive once, even during transient network outages.

## Operational Outcome
Valid events arrive signed and deduplicated. Exhausted deliveries land in a dead-letter queue for safe operator replay.

## Operational Scenarios
1. A calling service submits an event and the partner receives one signed webhook.
2. A duplicate submission with the same idempotency key skips a second delivery.
3. Repeated failures move the job to the dead-letter queue until an engineer replays it.

## Mission Acceptance Checks
- [ ] Every delivered webhook carries a valid HMAC-SHA256 signature.
- [ ] Duplicate idempotency keys never send a second outgoing request.
- [ ] Delivered jobs cannot move back to pending or replay again.

## Operational Constraints & Risks
- Downstream targets can time out or return errors unpredictably.
- Manual retries must never double-charge or double-notify partners.
