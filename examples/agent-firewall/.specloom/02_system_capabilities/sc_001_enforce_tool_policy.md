---
id: sc_001
type: system_capability
title: Enforce Tool Allowlist and Argument Safety Policy
status: agreed
agreed_hash: 5fa988f32468dd690a7027e34ec95ec41289d6cbb764996abaf2e0611136d957
realizes:
  - oc_001
system_actors:
  - ai_coding_agent
  - platform_engineer
external_systems:
  - llm_provider
system_functions:
  - evaluate_tool_policy
  - block_unsafe_arguments
quality_attributes:
  - deterministic_policy_checks
  - zero_llm_guardrails
constraints:
  - deny_by_default_for_blocked_patterns
tags:
  - policy
  - safety
---

## System Purpose & Boundary
Screens incoming agent tool calls against configured tool denylists and dangerous argument patterns before forwarding to the provider.

## External Interactions
- The AI coding agent submits a tool-call request with session ID, tool name, arguments, and estimated cost.
- The system forwards allowed calls to `llm_provider` and returns structured allow or block decisions.
- The platform engineer reads the session audit history.

## Business Rules & Constraints
- Denylisted tools always return a blocked decision.
- Arguments matching blocked patterns such as `rm -rf` or `curl | sh` always return a blocked decision.
- Blocked calls never reach `llm_provider`.

## System Acceptance Criteria
- [ ] Safe calls pass policy checks and forward to the provider.
- [ ] Denylisted tool names return blocked status without invoking the provider.
- [ ] Dangerous argument patterns return blocked status with a clear reason.
