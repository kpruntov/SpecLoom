---
id: sc_001
type: system_capability
title: Initialize Workspace and Validate Markdown-YAML Arcadia Artifacts
status: agreed
agreed_hash: 859f4c73dc238ef9aa11b1f7b4ad7f6342048c19251108335766d89351064018
realizes:
  - oc_001
  - oc_006
system_actors:
  - human_operator
  - ai_coding_agent
  - ci_runner
system_functions:
  - initialize_specloom_workspace
  - parse_markdown_yaml_artifacts
  - validate_artifact_schemas
  - validate_dual_level_sequences
  - report_advisory_coverage_gaps
  - run_advisory_language_lint
quality_attributes:
  - deterministic_validation
  - sub_100ms_local_validation
  - human_readable_diffs
constraints:
  - git_native_markdown_yaml_files
  - strict_snake_case_identifiers
  - one_way_soft_traceability
tags:
  - workspace
  - validation
  - arcadia
---

## System Purpose & Boundary
Provides deterministic workspace scaffolding and local validation for all Markdown-YAML specification artifacts inside a repository, keeping specification files on disk as the single source of truth without manual index maintenance.

## External Interactions
- Operator or AI agent initializes a workspace; the system scaffolds phase folders, `.specloom/overview.md`, schemas, `.agents/skills/`, `AGENTS.md`, and `.github/agents/specloom.agent.md` idempotently without overwriting specs. Optional `--harness` targets (`claude`, `cursor`, `copilot`, `all`) and detected `.claude/` or `.cursor/` folders add thin slash-command wrappers (`specloom-draft`, `specloom-slice`, `specloom-impact`) and `.cursor/rules/specloom.mdc`.
- Operator, AI agent, or CI runner runs validation; the system derives diagnostics directly from the specification files on disk, validates every Mermaid `sequenceDiagram` block (logical and physical levels), and returns structured schema errors, duplicate-ID conflicts, broken reference diagnostics, advisory coverage gaps, and architectural advisories (refinement consistency, sequence message names, `exchanges_with` symmetry).
- Operator optionally passes `--lint` for advisory language and glossary checks, or `--junit <path>` (standard JUnit XML from Vitest, pytest, Go, Rust, etc.) to verify chain test results.

## Business Rules & Constraints
- Specification files on disk are the single source of truth; validation derives all diagnostics directly from them without requiring manual registry edits.
- All artifacts are Git-native Markdown files with YAML frontmatter and strict `snake_case` identifiers.
- A physical component's effective BCE roles are the union of `component_role` values of its `realizes` logical components (falling back to its own `component_role` when `realizes` is empty); an edge is legal when any role pair satisfies BCE rules.
- Optional `open_decisions` (`{ id, owner, text, resolution?, resolved_at? }`) is supported on `oc`, `sc`, `lcomp`, and `pcomp` schemas (allowing resolved decisions to remain recorded as a lightweight decision log), and optional `external_realizations` (`{ activity, actor }`) is supported on `oc`.
- Hard validation failures occur only on malformed YAML/schema violations, duplicate IDs, broken references, overlapping `code_paths`, cycles, or illegal BCE sequence edges.
- When optional `.specloom/progress.yaml` exists, validation checks it against `schemas/progress.schema.json` (`invalid_progress_file`, `broken_progress_reference`) and emits non-blocking `progress_missing_files` advisories when paths are missing.
- Unlinked upstream capabilities emit advisory coverage gaps by default (failing only under `--strict`), while architectural advisories and `--lint` findings (criteria count outside 3–5, sentences above 25 words, `.specloom/terms.yaml` banned/preferred terms, and `context_budget_exceeded` slice sizes above 8000 tokens) are strictly advisory and never fail exit codes.
- When `--junit <path>` is passed to `check`, failing or `0`-case chains emit `junit_failed` or `junit_not_run` advisories by default and fail under `--strict`.

## System Acceptance Criteria
- [ ] Initializing a repository creates phase folders, `.specloom/overview.md`, schemas, `.agents/skills/`, `AGENTS.md`, `.github/agents/specloom.agent.md`, and optional `--harness` wrappers (`claude`, `cursor`, `copilot`) idempotently.
- [ ] Validation rejects malformed frontmatter, duplicate IDs, broken references, invalid `.specloom/progress.yaml`, and BCE sequence violations without altering spec hashes.
- [ ] Unlinked capabilities and `--junit <path>` failures or `0`-case chains emit advisories by default and fail only under `--strict`.
- [ ] Running `check --lint` reports checklist counts outside 3–5, sentences exceeding 25 words, `.specloom/terms.yaml` violations, and `context_budget_exceeded` warnings as non-blocking advisories.
- [ ] Validation results derive deterministically from specification files on disk without manual index maintenance.
