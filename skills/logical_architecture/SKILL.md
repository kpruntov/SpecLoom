---
name: logical_architecture
description: Define Phase 3 Arcadia Logical Architecture (lcomp_XXX) in Markdown with validated YAML frontmatter, grouping functions into cohesive, technology-agnostic components.
---

# Phase 3: Logical Architecture (Arcadia Logical Analysis)

## 1. Purpose (Arcadia Logical Analysis)
Logical Architecture decomposes agreed `system_capability` artifacts into cohesive, **technology-agnostic** `logical_component` boundaries. Each component owns a clear responsibility, a `component_role` (`interface`, `controller`, or `storage`), allocated `logical_functions`, and `logical_interfaces`—before deciding on concrete runtimes, libraries, or file layouts.

## 2. Artifact Format & Rules
- **File Path:** `.specloom/03_logical_architecture/lcomp_XXX_<slug>.md` (one file per component, `snake_case` filename).
- **Schema Validation:** YAML frontmatter MUST validate against `schemas/logical_component.schema.json`.
- **Naming Convention:** All identifiers, keys, `logical_functions`, `logical_interfaces`, and `tags` MUST use `snake_case` (`^[a-z][a-z0-9_]*$`).
- **Writing Style (ASD-STE100):** Write all specification prose in Simplified Technical English (ASD-STE100): use short sentences (max 20 words for instructions, 25 words for descriptions), active voice, one idea per sentence, one approved term per concept, and zero ambiguous qualifiers.
- **Component Roles (BCE Discipline):**
  - `interface` — External boundary adapters receiving requests from actors and formatting responses.
  - `controller` — Domain orchestration, validation, graph/impact, slicing, and reporting logic.
  - `storage` — Persistence and file/repository access layers.
- **Required Markdown Sections:**
  - `## Logical Responsibility & Boundary` — What this component owns vs. excludes.
  - `## Allocated Logical Functions` — Concise mapping of each `logical_function` to its responsibility.
  - `## Logical Exchanges & Domain Concepts` — Interfaces exposed/consumed and core domain data exchanged.
  - `## Design Rationale & Cohesion` — Why these functions belong together and how coupling is minimized.
- **One-Way Soft Links:** Point up to `sc_XXX` via `realizes`. Never edit parent `sc_*` files to add reverse links.
- **Symmetric Exchanges:** Keep `exchanges_with` symmetric across communicating `lcomp_*` pairs and align them with logical functional chain interactions.
- **Tech-Agnostic Guardrail:** Do NOT name specific npm packages, frameworks, CLI libraries, or concrete storage engines here.
- **Open Decisions Log:** Record unresolved choices in optional `open_decisions` (`id`, `owner`, `text`). When settled, add `resolution` and optional `resolved_at` instead of deleting the entry.
- **Challenge Before Drafting:** Do not blindly accept vague prompts. Surface 2–3 concrete edge cases, failure modes, or boundary risks before proposing a handshake, and log unresolved choices in `open_decisions`.

## 3. Execution Procedure (Propose -> Optional Draft Chains -> Handshake)
1. **Inspect Upstream SCs:** Read all `.specloom/02_system_capabilities/sc_*.md` files.
2. **Define Cohesive LCOMPs:** Partition system functions into cohesive `interface`, `controller`, and `storage` components covering all agreed `sc_*` capabilities. Write drafts with `status: draft` and `agreed_hash: null`.
3. **Optional Draft Functional Chains:** On complex or multi-service projects, use `skills/functional_chains/SKILL.md` to create `refinement_stage: logical_draft` `fchain_*` flows and catch coupling errors early. Skip this step on small or medium projects and define functional chains directly in Phase 5.
4. **Present Summary & Halt for Handshake:** Output concise tables for `lcomp_*` (and any optional `logical_draft` `fchain_*`), confirm 100% SC coverage, and **halt for explicit human Handshake** before Phase 4 (`physical_architecture`).

## 4. Minimal Example

```markdown
---
id: lcomp_001
type: logical_component
title: Operator and Agent Gateway
status: draft
agreed_hash: null
component_role: interface
realizes:
  - sc_006
logical_functions:
  - parse_command_or_tool_request
  - dispatch_to_engine_controllers
  - format_structured_or_human_output
logical_interfaces:
  - command_request_port
  - tool_invocation_port
exchanges_with:
  - lcomp_003
tags:
  - gateway
  - interface
---

## Logical Responsibility & Boundary
Translates external requests from human operators, AI agents, and CI runners into controller calls without holding domain state.

## Allocated Logical Functions
- `parse_command_or_tool_request`: Normalizes incoming arguments and parameters.
- `dispatch_to_engine_controllers`: Routes requests to the appropriate controller port.
- `format_structured_or_human_output`: Renders deterministic JSON or readable text.

## Logical Exchanges & Domain Concepts
Exposes `command_request_port` and `tool_invocation_port` externally; exchanges structured requests and responses with controller components.

## Design Rationale & Cohesion
Isolates external interaction protocols from core engine rules so CLI and tool surfaces share identical semantics.
```
