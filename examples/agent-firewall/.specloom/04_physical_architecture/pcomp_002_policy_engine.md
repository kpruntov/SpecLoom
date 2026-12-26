---
id: pcomp_002
type: physical_component
title: Policy and Budget Controller
status: agreed
agreed_hash: 8c6fb7e7b39014fe593ce2b9b0300682b3623bdfb42e69ac54661078aca08b03
pcomp_type: behavioral
component_role: controller
realizes:
  - lcomp_002
runtime_stack:
  - node_esm_20
  - typescript_5
code_paths:
  - src/policy_engine.ts
interfaces:
  - evaluate_tool_call
depends_on:
  - pcomp_003
tags:
  - policy
  - controller
---

## Physical Boundary & Runtime
Implements deterministic tool allowlist, argument regex, and budget-cap evaluation in pure TypeScript.

## Concrete Interfaces & Contracts
Exports `evaluate_tool_call` returning a typed `firewall_decision` with `allowed`, `code`, and `reason`.

## Key Technical Decisions
Uses plain regular expressions and arithmetic with zero external packages.

## Deployment & Code Mapping
Owns `src/policy_engine.ts`.
