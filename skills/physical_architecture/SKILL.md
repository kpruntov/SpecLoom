---
name: physical_architecture
description: Define Phase 4 Arcadia Physical Architecture (pcomp_XXX) in Markdown with validated YAML frontmatter, binding logical components to concrete modules, runtimes, and disjoint code paths.
---

# Phase 4: Physical Architecture (Arcadia Physical Analysis)

## 1. Purpose (Arcadia Physical Analysis)
Physical Architecture binds agreed `logical_component` boundaries to concrete runtimes, libraries, deployment nodes, and source paths. Each `physical_component` defines explicit interfaces, lightweight technical decisions, and strictly disjoint `code_paths` so single agents or parallel workers can implement modules without ownership conflicts.

## 2. Artifact Format & Rules
- **File Path:** `.specloom/04_physical_architecture/pcomp_XXX_<slug>.md` (one file per component, `snake_case` filename).
- **Schema Validation:** YAML frontmatter MUST validate against `schemas/physical_component.schema.json`.
- **Naming Convention:** All identifiers, keys, `runtime_stack`, `interfaces`, and `tags` MUST use `snake_case` (`^[a-z][a-z0-9_]*$`).
- **Writing Style (ASD-STE100):** Write all specification prose in Simplified Technical English (ASD-STE100): use short sentences (max 20 words for instructions, 25 words for descriptions), active voice, one idea per sentence, one approved term per concept, and zero ambiguous qualifiers.
- **Component Kinds & Ownership:**
  - Use `pcomp_type: behavioral` for software modules (`interface`, `controller`, or `storage`), each requiring disjoint `code_paths`.
  - Use `pcomp_type: node` for deployment or package hosts (`component_role: deployment`) that list hosted components in `hosts`. A `node` component may omit `code_paths` when no manifest or infrastructure file exists.
  - Optional `@spec <id>` code comments remain advisory.
  - Keep `depends_on` references acyclic.
- **Required Markdown Sections:**
  - `## Physical Boundary & Runtime` — Concrete module scope, runtime environment, and hosting boundary.
  - `## Concrete Interfaces & Contracts` — Exact exported entrypoints, signatures, payloads, or binary interfaces.
  - `## Key Technical Decisions` — Concise technology and tradeoff rationale replacing separate decision documents.
  - `## Deployment & Code Mapping` — Owned `code_paths` and packaging or runtime expectations.
- **One-Way Soft Links:** Point up to `lcomp_XXX` via `realizes`. Never edit parent `lcomp_*` files to add reverse links.
- **Avoid Hollow Pass-Through Layers:** A `pcomp_*` inherits effective BCE roles from every `lcomp_*` in its `realizes` list. Group cohesive capabilities in one physical module instead of splitting artificial pass-through layers solely for BCE connectivity.
- **Implementation Progress:** Track live module coding in `.specloom/progress.yaml` (`not_started | in_progress | implemented`); devs or agents update this directly without altering `agreed_hash`.
- **Open Decisions Log:** Record unresolved choices in optional `open_decisions` (`id`, `owner`, `text`). When settled, add `resolution` and optional `resolved_at` instead of deleting the entry.
- **Challenge Before Drafting:** Do not blindly accept vague prompts. Surface 2–3 concrete edge cases, failure modes, or boundary risks before proposing a handshake, and log unresolved choices in `open_decisions`.
- **Context Budget:** Keep each `pcomp_*` slice focused so `specloom context <id>` stays within the recommended `~8000` token budget (`specloom check --lint` warns via `context_budget_exceeded`).

## 3. Execution Procedure (Inspect -> Map -> Validate -> Handshake)
1. **Inspect Agreed LCOMPs:** Read all `.specloom/03_logical_architecture/lcomp_*.md` files.
2. **Define PCOMPs:** Create `behavioral` and `node` components covering every `logical_component` with disjoint `code_paths` and acyclic `depends_on`. Write drafts with `status: draft` and `agreed_hash: null`.
3. **Verify Coverage & Disjointness:** Confirm 100% `lcomp_*` coverage, zero `code_paths` overlaps, and zero `depends_on` cycles.
4. **Present Summary & Halt for Handshake:** Output a concise summary table and **halt for explicit human Handshake** before Phase 5 (`functional_chains` physical refinement).

## 4. Minimal Example

```markdown
---
id: pcomp_003
type: physical_component
title: Filesystem Workspace Store
status: draft
agreed_hash: null
pcomp_type: behavioral
component_role: storage
realizes:
  - lcomp_002
runtime_stack:
  - node_esm_20
  - typescript_5
  - node_fs_promises
code_paths:
  - src/storage/workspace_store.ts
  - src/domain/types.ts
interfaces:
  - read_spec_files
  - write_spec_file
tags:
  - storage
  - filesystem
---

## Physical Boundary & Runtime
Reads and writes specification files and bundled assets on the local filesystem using Node.js built-in promises APIs.

## Concrete Interfaces & Contracts
Exposes typed functions `read_spec_files` and `write_spec_file` to controller modules.

## Key Technical Decisions
Uses direct filesystem reads with zero lock files or native database addons; optional caching can attach later behind this port.

## Deployment & Code Mapping
Owns `src/storage/workspace_store.ts` and `src/domain/types.ts` inside the Node.js ESM package.
```
