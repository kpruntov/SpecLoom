---
id: sc_002
type: system_capability
title: Enforce Per-Session Token and Cost Budget Caps
status: agreed
agreed_hash: 030acfbf0cf3e5d18a96d620af7ff33574ef18ea7854285f967f1d5ca582eb07
realizes:
  - oc_001
system_actors:
  - ai_coding_agent
  - platform_engineer
external_systems:
  - llm_provider
system_functions:
  - track_session_budget
  - reject_over_budget_calls
  - record_audit_entry
quality_attributes:
  - strict_session_isolation
constraints:
  - rejected_calls_do_not_charge_budget
tags:
  - budget
  - audit
---

## System Purpose & Boundary
Tracks cumulative token and USD spend per session and rejects any call that exceeds the configured cap.

## External Interactions
- The AI coding agent sends requests with estimated token and USD cost values.
- The system forwards only calls within budget to `llm_provider`.
- The platform engineer queries recorded audit entries per session.

## Business Rules & Constraints
- Each session has an independent cumulative token and USD ledger.
- Calls exceeding remaining token or USD caps fail before forwarding.
- Rejected calls record an audit entry but leave session spend unchanged.

## System Acceptance Criteria
- [ ] Allowed calls accumulate token and USD spend accurately per session.
- [ ] Calls exceeding token or USD limits return blocked status without charging spend.
- [ ] Spend in one session never affects limits in another session.
