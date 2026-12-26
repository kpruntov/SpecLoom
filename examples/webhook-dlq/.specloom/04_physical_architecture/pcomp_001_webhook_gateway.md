---
id: pcomp_001
type: physical_component
title: Webhook Gateway Module
status: agreed
agreed_hash: cf08709274e70efc672d4f9bcfa8a5c8bd385a61bd89491dc27d83658b68322f
pcomp_type: behavioral
component_role: interface
realizes:
  - lcomp_001
runtime_stack:
  - node_esm_20
  - typescript_5
code_paths:
  - src/gateway.ts
interfaces:
  - submit_event
  - replay_dead_letter
  - deliver_http_payload
depends_on:
  - pcomp_002
tags:
  - gateway
  - interface
---

## Physical Boundary & Runtime
Provides the external TypeScript facade for submitting webhook events, listing dead letters, and replaying jobs.

## Concrete Interfaces & Contracts
Exports `create_webhook_gateway` exposing `submit_event`, `replay_dead_letter`, and `list_dead_letters`.

## Key Technical Decisions
Injects `deliver_http_payload` as a callback so tests run fast and offline without HTTP sockets.

## Deployment & Code Mapping
Owns `src/gateway.ts`.
