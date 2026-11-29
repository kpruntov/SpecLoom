---
id: sc_004
type: system_capability
title: Assemble Minimal Self-Contained Context Packs for AI Agents
status: agreed
agreed_hash: 6d64c8e986e554174a2768681093532901f4e6f4f6ff6280a4dc8a8364286155
realizes:
  - oc_004
  - oc_005
system_actors:
  - ai_coding_agent
  - ai_orchestrator
  - human_operator
system_functions:
  - slice_target_subgraph
  - bundle_upstream_intent_and_contracts
  - attach_mapped_code_and_test_references
  - output_compact_context_pack
quality_attributes:
  - minimal_token_footprint
  - deterministic_output
  - worker_self_sufficiency
constraints:
  - read_only_context_retrieval
  - machine_and_human_readable_output
tags:
  - context_pack
  - ai_steering
  - orchestration
---

## System Purpose & Boundary
Produces compact, self-contained context slices centered on a requested capability, component, or functional chain so single agents or isolated parallel workers receive everything required to act without reading the full specification.

## External Interactions
- AI agent, orchestrator, or operator requests context for a target artifact ID (in JSON or concise Markdown format); the system slices the minimal upstream and peer dependency subgraph and returns the assembled `context_pack`.

## Business Rules & Constraints
- A `context_pack` includes only the target artifact, its directly referenced components/interfaces/capabilities, relevant constraints/acceptance criteria, and declared code/test paths.
- Context retrieval is strictly read-only and side-effect-free so parallel workers never contend on shared state.
- Output remains deterministic and compact to prevent LLM attention dilution.

## System Acceptance Criteria
- [ ] Requesting context for a functional chain returns the chain, its participating components, parent system and operational capabilities, and mapped code/test paths while excluding unrelated artifacts.
- [ ] Output is available in both machine-parseable JSON (for orchestrators/MCP tools) and readable Markdown.
- [ ] Context retrieval writes no files or locks and returns identical results across repeated concurrent invocations.
