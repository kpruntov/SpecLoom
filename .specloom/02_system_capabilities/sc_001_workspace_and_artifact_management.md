---
id: sc_001
type: system_capability
title: Initialize Workspace and Validate Markdown-YAML Arcadia Artifacts
status: agreed
agreed_hash: 4f0aed6544a9f67ea939bee231267d0dab096f8f7e5612d55a9fb11d32c20e8e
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
  - report_advisory_coverage_gaps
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
- Operator or AI agent initializes a workspace; the system scaffolds the five Arcadia phase folders, validation schemas, and portable phase skills idempotently without overwriting existing specification files.
- Operator, AI agent, or CI runner runs validation; the system derives diagnostics directly from the specification files on disk and returns structured schema errors, duplicate-ID conflicts, broken reference diagnostics, and advisory coverage gaps.

## Business Rules & Constraints
- Specification files on disk are the single source of truth; validation derives all diagnostics directly from them without requiring manual registry edits.
- All artifacts are Git-native Markdown files with YAML frontmatter and strict `snake_case` identifiers.
- Hard validation failures occur only on malformed YAML/schema violations, duplicate IDs, or references pointing to non-existent IDs.
- Unlinked upstream capabilities or partial coverage emit advisory warnings by default, becoming non-zero failures only when explicit strict checking is requested in CI.

## System Acceptance Criteria
- [ ] Initializing a repository creates the five Arcadia phase folders, schemas, and phase skills idempotently without destroying existing artifacts.
- [ ] Validation rejects malformed frontmatter, duplicate IDs, and broken reference IDs with exact file-level error messages in under 100ms on typical project sizes.
- [ ] Unlinked capabilities appear as advisory coverage gaps in default checks and fail only under explicit strict validation mode.
- [ ] Validation results are derived deterministically from specification files on disk without requiring manual index maintenance.
