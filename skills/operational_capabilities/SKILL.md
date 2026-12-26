---
name: operational_capabilities
description: Define Phase 1 Arcadia Operational Capabilities (oc_XXX) in Markdown with validated YAML frontmatter before system or architecture design.
---

# Phase 1: Operational Capabilities (Arcadia Operational Analysis)

## 1. Purpose (Arcadia Operational Analysis)
Operational Capabilities define **why** the endeavor exists in the real world before any software system boundary or technology is assumed. Each artifact captures a concrete mission, the participating `operational_actors` (human roles, external teams, or agents), and the `operational_activities` they perform to deliver an observable operational outcome.

## 2. Artifact Format & Rules
- **File Path:** `.specloom/01_operational_capabilities/oc_XXX_<slug>.md` (one file per capability, `snake_case` filename).
- **Schema Validation:** YAML frontmatter MUST validate against `schemas/operational_capability.schema.json`.
- **Naming Convention:** All identifiers, keys, `operational_actors`, `operational_activities`, and `tags` MUST use `snake_case` (`^[a-z][a-z0-9_]*$`).
- **Writing Style (ASD-STE100):** Write all specification prose in Simplified Technical English (ASD-STE100): use short sentences (max 20 words for instructions, 25 words for descriptions), active voice, one idea per sentence, one approved term per concept, and zero ambiguous qualifiers.
- **Required Markdown Sections:**
  - `## Mission & Context` — Real-world problem, domain context, and who cares.
  - `## Operational Outcome` — Observable value or state achieved when this capability succeeds.
  - `## Operational Scenarios` — High-level real-world flows between operational actors (optional Mermaid diagram).
  - `## Mission Acceptance Checks` — 3–5 concrete, observable `- [ ]` checks a human can observe or demonstrate at acceptance to confirm the real-world mission is served (top-of-the-V TDD; no separate verification phase).
  - `## Operational Constraints & Risks` — Real-world constraints, team boundaries, or risks shaping the mission.
- **System-Agnostic Guardrail:** Do NOT mention implementation details, APIs, databases, UI frameworks, or internal software components here.
- **Root Node Policy:** Operational Capabilities are root nodes. No mandatory upstream or downstream traceability links are required.
- **Open Decisions Log:** Record unresolved choices in optional `open_decisions` (`id`, `owner`, `text`). When settled, add `resolution` and optional `resolved_at` instead of deleting the entry.
- **Challenge Before Drafting:** Do not blindly accept vague prompts. Surface 2–3 concrete edge cases, failure modes, or boundary risks before proposing a handshake, and log unresolved choices in `open_decisions`.

## 3. Execution Procedure (Propose -> Refine -> Handshake)
1. **Inspect Existing State & Overview:** Check `.specloom/01_operational_capabilities/` for any existing `oc_*.md` files so IDs and scopes stay disjoint, and check `.specloom/overview.md`.
2. **Propose & Capture Overview:** From the user's brief, fill `.specloom/overview.md` (project `name`, 1-line `tagline`, 2–3 sentence `## What It Is`, and `## Scope & Boundaries`), and draft a focused, non-overlapping set of capabilities (typically 3–7). If the user's intent is ambiguous, ask at most 1–2 targeted questions (avoid bulk questioning).
3. **Author Drafts:** Write each file as `oc_XXX_<slug>.md` with `status: draft` and `agreed_hash: null`.
4. **Present Summary & Halt for Handshake:** Output `.specloom/overview.md` and a concise Markdown table (`id`, `title`, `operational_actors`, `outcome`) and **halt for explicit human confirmation (Handshake)** before advancing to Phase 2 (`system_capabilities`).

## 4. Minimal Example

```markdown
---
id: oc_001
type: operational_capability
title: Align Humans and AI on System Intent Before Coding
status: draft
agreed_hash: null
operational_actors:
  - product_owner
  - system_architect
  - developer
  - ai_coding_agent
operational_activities:
  - capture_operational_intent
  - review_and_handshake_baseline
tags:
  - governance
  - alignment
---

## Mission & Context
Product owners, architects, developers, and AI coding agents need a shared, unambiguous baseline of operational goals before any code is written.

## Operational Outcome
All participants share an agreed, versioned specification baseline with explicit human sign-off before downstream design or implementation starts.

## Operational Scenarios
1. Product owner describes the real-world goal and constraints.
2. AI agent drafts structured operational capabilities for review.
3. Human stakeholders review, refine, and explicitly handshake the baseline.

## Mission Acceptance Checks
- [ ] A human product owner can review a concise summary of all operational capabilities and confirm scope before architecture or coding starts.
- [ ] Agreed capabilities stay locked against silent edits unless explicitly re-handshaked.
- [ ] Delivered slices roll up test readiness to each agreed capability for final milestone acceptance.

## Operational Constraints & Risks
- Humans work asynchronously across sessions and cannot review sprawling boilerplate.
- AI agents lose focus when specification prose and cross-links become too dense.
```
