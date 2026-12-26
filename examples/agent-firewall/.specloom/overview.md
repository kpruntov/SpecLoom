---
name: Agent Firewall
tagline: Deterministic tool-call and budget guardrail for AI coding agents
---

## What It Is
Agent Firewall sits between an AI coding agent and an external LLM provider. It blocks denylisted tools, rejects dangerous argument patterns, and enforces per-session spend caps.

## Scope & Boundaries
- **In scope:** Tool policy checks, session token and cost tracking, and in-memory audit logging.
- **Out of scope:** Provider authentication, persistent database storage, and network retries.
