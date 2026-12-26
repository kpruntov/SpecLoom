---
id: lcomp_001
type: logical_component
title: Webhook Gateway Boundary
status: agreed
agreed_hash: 4e6703df707797bc3d47bfb6b034a66f49d3acb6bc6754b7bfaa4a1eaeb5c9d9
component_role: interface
realizes:
  - sc_001
  - sc_002
logical_functions:
  - accept_webhook_event
  - dispatch_target_http
  - accept_replay_request
logical_interfaces:
  - webhook_ingress_port
  - target_egress_port
exchanges_with:
  - lcomp_002
tags:
  - gateway
  - interface
---

## Logical Responsibility & Boundary
Owns external calls from calling services, ops engineers, and the remote webhook target.

## Allocated Logical Functions
- `accept_webhook_event`: Accepts outgoing event submissions and returns delivery status.
- `dispatch_target_http`: Sends signed payloads to the external target.
- `accept_replay_request`: Exposes dead-letter listing and replay operations.

## Logical Exchanges & Domain Concepts
Exposes `webhook_ingress_port` and `target_egress_port`. Delegates workflow rules to `lcomp_002`.

## Design Rationale & Cohesion
Keeps external transport separate from retry state and signing logic.
