---
id: oc_001
type: operational_capability
title: Protect AI Agent Sessions From Unsafe Calls and Runaway Spend
status: agreed
agreed_hash: 6bd8b4068bfda1d03cb51aa997e9233543f9d65e813c0980242090d8579b3ce2
operational_actors:
  - platform_engineer
  - ai_coding_agent
operational_activities:
  - review_agent_policy
  - audit_session_spend
open_decisions:
  - id: dec_budget_charge_timing
    owner: platform_team
    text: Should rejected over-budget calls increment session spend?
    resolution: Rejected calls never charge the session budget. Only allowed calls record spend.
    resolved_at: "2026-12-26"
tags:
  - security
  - governance
---

## Mission & Context
Platform engineers want AI coding agents to call tools safely without risking destructive commands or runaway API bills.

## Operational Outcome
Unsafe tool calls and over-budget requests fail before reaching the LLM provider. Engineers can inspect every decision.

## Operational Scenarios
1. An agent calls an allowed tool within budget and receives a provider response.
2. An agent calls a denylisted tool or destructive argument and receives a block decision.
3. An agent exceeds its session cost cap and stops without incurring extra charges.

## Mission Acceptance Checks
- [ ] Allowed calls within budget reach the provider and update session spend.
- [ ] Denylisted tools and destructive arguments never reach the provider.
- [ ] Every allow or block decision appears in the session audit log.

## Operational Constraints & Risks
- Checks must stay deterministic and avoid using another LLM to police tool calls.
- Each session requires strict spend isolation from other concurrent sessions.
