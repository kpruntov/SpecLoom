---
id: fchain_001
type: functional_chain
title: Evaluate Tool Policy and Block Unsafe Calls
status: agreed
agreed_hash: f9e36eba7dda815dc221f39086419f04ba8e65b559d71cfa85031c2a0f705ac1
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
  - tests/fchain_001_tool_policy.test.ts
tags:
  - policy
  - safety
---

## Flow Objective & Trigger
Starts when an AI coding agent invokes a tool through the firewall gateway. Allows safe calls and blocks unsafe calls.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant ai_coding_agent
    participant pcomp_001 as pcomp_001_gateway
    participant pcomp_002 as pcomp_002_policy_engine
    participant pcomp_003 as pcomp_003_session_store
    participant llm_provider
    ai_coding_agent->>pcomp_001: handle_tool_request
    pcomp_001->>pcomp_002: evaluate_tool_call
    pcomp_002->>pcomp_003: get_session_usage
    pcomp_003-->>pcomp_002: session_usage
    pcomp_002->>pcomp_003: record_decision
    pcomp_003-->>pcomp_002: audit_entry
    pcomp_002-->>pcomp_001: firewall_decision
    pcomp_001->>llm_provider: forward_to_provider
    llm_provider-->>pcomp_001: provider_response
    pcomp_001-->>ai_coding_agent: tool_call_result
```

## Verification Criteria
- [ ] Allowed tools within budget forward to the provider and return its output.
- [ ] Denylisted tools are blocked and never call the provider.
- [ ] Dangerous argument patterns are blocked and recorded in the audit log.
