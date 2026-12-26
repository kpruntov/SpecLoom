---
id: lcomp_003
type: logical_component
title: Session Audit Store
status: agreed
agreed_hash: ba4ae3c6eedd805cb1f5a7a90d4dae89b14462f88d8597275a731307448c799a
component_role: storage
realizes:
  - sc_002
logical_functions:
  - read_session_totals
  - append_audit_record
logical_interfaces:
  - session_ledger_port
exchanges_with:
  - lcomp_002
tags:
  - storage
  - audit
---

## Logical Responsibility & Boundary
Persists cumulative session spend and ordered allow or block audit records.

## Allocated Logical Functions
- `read_session_totals`: Returns current token and USD totals for a session.
- `append_audit_record`: Stores a decision and updates totals when allowed.

## Logical Exchanges & Domain Concepts
Serves read and write operations strictly to `lcomp_002`.

## Design Rationale & Cohesion
Isolates persistence so an in-memory map can later swap to Redis or SQL without changing rules.
