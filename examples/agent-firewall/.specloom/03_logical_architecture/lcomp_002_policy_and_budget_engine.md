---
id: lcomp_002
type: logical_component
title: Policy and Budget Engine
status: agreed
agreed_hash: 88c47affd97c4d9f35d05856c6bc0b9e60b2bf3262a2cbb8fd74c1ddde9a98c4
component_role: controller
realizes:
  - sc_001
  - sc_002
logical_functions:
  - check_tool_rules
  - check_budget_limits
logical_interfaces:
  - policy_decision_port
exchanges_with:
  - lcomp_001
  - lcomp_003
tags:
  - policy
  - controller
---

## Logical Responsibility & Boundary
Evaluates tool denylists, blocked argument patterns, and remaining session budget before returning a decision.

## Allocated Logical Functions
- `check_tool_rules`: Checks tool names and serialized arguments against safety rules.
- `check_budget_limits`: Compares request cost against current session spend.

## Logical Exchanges & Domain Concepts
Receives requests from `lcomp_001`. Reads usage and records audit decisions through `lcomp_003`.

## Design Rationale & Cohesion
Centralizes all safety and budget invariants in one pure controller layer.
