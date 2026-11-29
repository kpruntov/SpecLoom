---
id: sc_006
type: system_capability
title: Provide Minimal CLI, Thin Stateless MCP Server, and Portable Phase Skills
status: agreed
agreed_hash: 84cba3efd630e12b792c0f34515118b9eee7e64ec86e7831dc0589e59dfaee17
realizes:
  - oc_004
  - oc_005
system_actors:
  - human_operator
  - ai_coding_agent
  - ai_orchestrator
  - ci_runner
system_functions:
  - execute_cli_commands
  - expose_stateless_mcp_tools
  - distribute_portable_phase_skills
  - support_concurrent_multi_agent_calls
quality_attributes:
  - lock_free_concurrency
  - cross_harness_portability
constraints:
  - small_deterministic_tool_surface
  - no_monolithic_mcp_prompts
tags:
  - cli
  - mcp
  - skills
  - harness
---

## System Purpose & Boundary
Exposes the deterministic specification engine through a compact CLI and a 1:1 stateless MCP tool server, paired with portable `SKILL.md` phase and orchestrator skills that work across diverse AI agent harnesses.

## External Interactions
- Human operator or CI runner invokes concise CLI commands (`init`, `status`, `check`, `context`, `impact`, `handshake`, `export`, `upgrade`).
- AI agent or orchestrator invokes equivalent stateless MCP tools over stdio or loads portable `SKILL.md` phase instructions directly into its native workflow.

## Business Rules & Constraints
- Model steering lives in concise, portable `SKILL.md` files rather than rigid, monolithic MCP prompts.
- All read and query operations are stateless and lock-free so multiple concurrent worker agents can call tools safely in parallel.
- CLI commands and MCP tools expose consistent semantics and deterministic JSON or readable text outputs.

## System Acceptance Criteria
- [ ] Both the CLI and stateless MCP server expose the compact command surface (`init`, `status`, `check`, `context`, `impact`, `handshake`, `export`, `upgrade`) with consistent JSON/text outputs.
- [ ] Portable `SKILL.md` files cover all five Arcadia phases plus orchestration without requiring an active MCP prompt server.
- [ ] Parallel read and context calls from multiple worker agents complete cleanly without lock contention.
