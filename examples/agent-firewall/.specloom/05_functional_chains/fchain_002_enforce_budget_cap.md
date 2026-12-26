---
id: fchain_002
type: functional_chain
title: Enforce Per-Session Budget Cap and Audit Spend
status: agreed
agreed_hash: e2a3a323814b69041a10257e65b6a627524ddf9d31c105e20619882a6157e85e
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
  - tests/fchain_002_budget_cap.test.ts
tags:
  - budget
  - audit
---

## Flow Objective & Trigger
Starts when repeated agent tool calls consume session token and USD budgets. Stops over-budget calls before forwarding.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant ai_coding_agent
    participant platform_engineer
    participant pcomp_001 as pcomp_001_gateway
    participant pcomp_002 as pcomp_002_policy_engine
    participant pcomp_003 as pcomp_003_session_store
    ai_coding_agent->>pcomp_001: handle_tool_request
    pcomp_001->>pcomp_002: evaluate_tool_call
    pcomp_002->>pcomp_003: get_session_usage
    pcomp_003-->>pcomp_002: session_usage
    pcomp_002->>pcomp_003: record_decision
    pcomp_003-->>pcomp_002: audit_entry
    pcomp_002-->>pcomp_001: budget_exceeded_decision
    pcomp_001-->>ai_coding_agent: blocked_result
    platform_engineer->>pcomp_001: get_session_audit
    pcomp_001-->>platform_engineer: audit_entries
```

## Verification Criteria
- [ ] Allowed calls accumulate token and USD totals for the active session.
- [ ] Over-budget calls fail with `budget_exceeded` and leave spend unchanged.
- [ ] Budgets remain strictly isolated across distinct session IDs.
