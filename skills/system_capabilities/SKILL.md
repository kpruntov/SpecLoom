---
name: system_capabilities
description: Define Phase 2 Arcadia System Capabilities (sc_XXX) in Markdown with validated YAML frontmatter, capturing black-box behavior, constraints, NFRs, and acceptance criteria.
---

# Phase 2: System Capabilities (Arcadia System Analysis)

## 1. Purpose (Arcadia System Analysis)
System Capabilities translate agreed `operational_capability` artifacts into **what the system does at its external boundary**. Each artifact consolidates black-box behavior, external actor interactions, domain rules, quality attributes, constraints, and testable system acceptance criteria into one coherent unit.

## 2. Artifact Format & Rules
- **File Path:** `.specloom/02_system_capabilities/sc_XXX_<slug>.md` (one file per system capability, `snake_case` filename).
- **Schema Validation:** YAML frontmatter MUST validate against `schemas/system_capability.schema.json`.
- **Naming Convention:** All identifiers, keys, `system_actors`, `external_systems`, `system_functions`, `quality_attributes`, `constraints`, and `tags` MUST use `snake_case` (`^[a-z][a-z0-9_]*$`).
- **Actors vs. External Systems:** List humans, agents, and operators in `system_actors`. Optionally list external APIs, databases, or third-party services in `external_systems` so C4 diagrams render them separately on the right side of the system boundary.
- **Writing Style (ASD-STE100):** Write all specification prose in Simplified Technical English (ASD-STE100): use short sentences (max 20 words for instructions, 25 words for descriptions), active voice, one idea per sentence, one approved term per concept, and zero ambiguous qualifiers.
- **Required Markdown Sections:**
  - `## System Purpose & Boundary` — What external problem this capability solves and what sits inside vs. outside the system boundary.
  - `## External Interactions` — Observable inputs, outputs, and exchanges with `system_actors`.
  - `## Business Rules & Constraints` — Domain rules, quality expectations (NFRs), and hard constraints governing this capability.
  - `## System Acceptance Criteria` — 3–5 concrete, testable `- [ ]` black-box criteria verifying system behavior.
- **One-Way Soft Links:** Reference parent Operational Capabilities (`oc_XXX`) via `realizes`. Never edit parent `oc_*` files to add reverse links.
- **Black-Box Guardrail:** Describe external behavior, contracts, and constraints only—do NOT design internal logical components, physical modules, or code layouts here.
- **Open Decisions Log:** Record unresolved choices in optional `open_decisions` (`id`, `owner`, `text`). When settled, add `resolution` and optional `resolved_at` instead of deleting the entry.
- **Challenge Before Drafting:** Do not blindly accept vague prompts. Surface 2–3 concrete edge cases, failure modes, or boundary risks before proposing a handshake, and log unresolved choices in `open_decisions`.

## 3. Execution Procedure (Propose -> Refine -> Handshake)
1. **Inspect Upstream OCs:** Read all `.specloom/01_operational_capabilities/oc_*.md` files (confirming Phase 1 is handshaked, or flagging any unagreed drafts).
2. **Propose & Cover:** Draft a clean, non-overlapping set of System Capabilities covering all agreed Operational Capabilities. Ask 1–2 targeted questions if external boundary behavior is ambiguous.
3. **Author Drafts:** Write each file as `sc_XXX_<slug>.md` with `status: draft` and `agreed_hash: null`.
4. **Present Summary & Halt for Handshake:** Output a concise Markdown table (`id`, `title`, `realizes`, `system_functions`, acceptance criteria count) plus an OC coverage check, and **halt for explicit human confirmation (Handshake)** before advancing to Phase 3 (`logical_architecture`).

## 4. Minimal Example

```markdown
---
id: sc_001
type: system_capability
title: Initialize Workspace and Validate Markdown-YAML Arcadia Artifacts
status: draft
agreed_hash: null
realizes:
  - oc_001
system_actors:
  - human_operator
  - ai_coding_agent
  - ci_runner
system_functions:
  - initialize_specloom_workspace
  - parse_markdown_yaml_artifacts
  - validate_artifact_schemas
quality_attributes:
  - deterministic_validation
  - sub_100ms_local_validation
constraints:
  - git_native_markdown_yaml_files
  - strict_snake_case_identifiers
tags:
  - workspace
  - validation
---

## System Purpose & Boundary
Provides deterministic workspace scaffolding and local schema/reference validation for specification files inside the project repository without requiring external servers.

## External Interactions
- Operator or agent requests workspace initialization; system creates phase directories, schemas, and skills without overwriting existing specs.
- Operator, agent, or CI runner invokes validation; system returns schema errors, broken references, and advisory coverage gaps.

## Business Rules & Constraints
- Hard failures occur only on invalid schemas, duplicate IDs, or broken references; unlinked coverage gaps are advisory unless strict mode is requested.

## System Acceptance Criteria
- [ ] Initializing an empty repository scaffolds all five phase directories, schemas, and skills idempotently.
- [ ] Validation rejects invalid YAML frontmatter, duplicate IDs, and broken reference IDs with clear file-level diagnostics.
- [ ] Unlinked upstream capabilities emit advisory warnings without failing default validation.
```
