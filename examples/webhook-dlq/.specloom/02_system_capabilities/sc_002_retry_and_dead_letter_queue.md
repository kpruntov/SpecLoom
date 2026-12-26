---
id: sc_002
type: system_capability
title: Retry Transient Failures With Backoff and Dead-Letter Queue
status: agreed
agreed_hash: 5b640de855eeef350c75d6ceb15069a4dee6acd9b13afe8cfb404285bc2c7252
realizes:
  - oc_001
system_actors:
  - calling_service
  - ops_engineer
external_systems:
  - webhook_target
system_functions:
  - retry_with_backoff
  - move_to_dead_letter
  - replay_dead_letter_job
quality_attributes:
  - bounded_retries
  - safe_state_transitions
constraints:
  - delivered_jobs_are_terminal
tags:
  - retries
  - dlq
---

## System Purpose & Boundary
Retries failed webhook deliveries using exponential backoff, moves exhausted jobs to a dead-letter queue, and supports guarded operator replay.

## External Interactions
- The system retries failed deliveries against `webhook_target` up to `max_attempts`.
- The ops engineer lists dead-letter jobs and triggers manual replay.

## Business Rules & Constraints
- Backoff delays double after each failed attempt (`base_delay_ms * 2^(attempt - 1)`).
- Exhausted jobs transition to `dead_letter` with the last error message recorded.
- Jobs in state `delivered` reject replay requests and stay terminal.

## System Acceptance Criteria
- [ ] Transient failures retry with exponential backoff until delivery succeeds.
- [ ] Exhausted attempts transition the job to `dead_letter` for inspection.
- [ ] Replaying a `dead_letter` job re-attempts delivery while `delivered` jobs reject replay.
