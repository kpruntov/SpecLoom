---
id: oc_004
type: operational_capability
title: Steer AI Agents with Minimal, Role-Appropriate Context
status: agreed
agreed_hash: b41b4ad748a3ee073124b8555604fb0a40588599d3dd055ebc77c1fdb10fcd1f
operational_actors:
  - system_architect
  - developer
  - ai_coding_agent
operational_activities:
  - assemble_focused_context
  - apply_phase_guidance
  - keep_specification_and_code_coherent
tags:
  - ai_steering
  - context_management
  - ergonomics
---

## Mission & Context
AI coding agents degrade when flooded with the entire specification, burdened with dozens of overlapping commands, or constrained by heavyweight prompts that fight their native planning and editing workflows. Agents need concise, portable phase guidance and surgical context slices containing only what is required for the task at hand.

## Operational Outcome
Any compatible AI coding agent can adopt the current engineering phase cleanly and receive a minimal, self-contained slice of relevant intent, boundaries, and code or test references without context dilution.

## Operational Scenarios
1. Human or agent initiates work in a specific engineering phase using concise, portable phase guidance.
2. Only the focused context slice for the target capability, component, or flow is assembled into the active session.
3. AI coding agent executes within clear boundaries, updating code, tests, or specification artifacts coherently.
4. Across sessions or different agent harnesses, steering stays consistent without vendor lock-in.

## Mission Acceptance Checks
- [ ] An AI coding agent starting a fresh session on a single component or flow receives only its relevant upstream intent, boundary contracts, and mapped code or test paths.
- [ ] Portable phase guidance works across different agent harnesses without requiring proprietary prompt locks or bulky methodology preambles.
- [ ] Agents can keep code and specifications aligned without mandatory trace boilerplate across every source file.

## Operational Constraints & Risks
- Attention dilution occurs rapidly when prompts mix verbose methodology rules with unrelated specification history.
- Heavy protocol lock-in breaks compatibility as agent harnesses evolve native skills, planning, and tool-use patterns.
- Code-to-specification references should assist understanding and impact checks without forcing intrusive boilerplate across every source file.
