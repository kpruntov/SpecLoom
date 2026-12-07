---
id: sc_004
type: system_capability
title: Assemble Minimal Self-Contained Context Packs for AI Agents
status: agreed
agreed_hash: 6e4f229a8833c13e471d77d4ebf9fdeb6e57dd4513cf4b2b2137575c376de3af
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
- AI agent, orchestrator, or operator requests context for a target artifact ID (in JSON or concise Markdown format, with optional `--slice <fchain_id>` filtering when targeting a physical component); the system slices the minimal upstream and peer dependency subgraph and returns the assembled `context_pack`.

## Business Rules & Constraints
- A `context_pack` includes only the target artifact, its directly referenced components/interfaces/capabilities, relevant constraints/acceptance criteria, and declared code/test paths.
- Targeting a `physical_component` attaches `test_paths` and `## Verification Criteria` from all `functional_chain` artifacts listing it in `physical_components`, or only the specified chain when `--slice <fchain_id>` is supplied.
- When `.specloom/progress.yaml` exists, `context_pack` attaches current `progress` (`state` and optional `note`) for target, related components, and referencing chains.
- Context retrieval is strictly read-only and side-effect-free so parallel workers never contend on shared state.
- Output remains deterministic and compact to prevent LLM attention dilution.

## System Acceptance Criteria
- [ ] Requesting context for a functional chain returns the chain, its participating components, parent system and operational capabilities, and mapped code/test paths while excluding unrelated artifacts.
- [ ] Requesting context for a `physical_component` includes `test_paths` and verification criteria from referencing functional chains, and `--slice <fchain_id>` scopes output to one chain.
- [ ] When `.specloom/progress.yaml` exists, `context_pack` includes delivery `state` and `note` for target `pcomp_*` or `fchain_*` and related dependencies.
- [ ] Output is available in both machine-parseable JSON (for orchestrators/MCP tools) and readable Markdown.
- [ ] Context retrieval writes no files or locks and returns identical results across repeated concurrent invocations.
