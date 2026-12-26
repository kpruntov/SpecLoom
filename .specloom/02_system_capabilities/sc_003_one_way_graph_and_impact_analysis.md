---
id: sc_003
type: system_capability
title: Build Derived One-Way Graph and Compute Change Blast Radius
status: agreed
agreed_hash: 1141e7bc5a96e9dbf0096c1955afa9e9effb8fa2575dc239608ef369ded1b72e
realizes:
  - oc_002
  - oc_006
system_actors:
  - human_operator
  - ai_coding_agent
  - ai_orchestrator
system_functions:
  - build_derived_trace_graph
  - scan_optional_code_mentions
  - resolve_mapped_code_and_test_paths
  - compute_upstream_and_downstream_impact
  - compute_changed_files_impact
quality_attributes:
  - lock_free_concurrent_reads
  - sub_100ms_local_queries
constraints:
  - spec_files_as_single_source_of_truth
  - derived_rebuildable_index
  - one_way_child_to_parent_links
  - optional_code_trace_comments
tags:
  - graph
  - impact_analysis
  - traceability
---

## System Purpose & Boundary
Constructs a derived dependency graph directly from specification files and optional code annotations, computing upstream lineage and downstream blast radius for any changed artifact while keeping concurrent reads lock-free.

## External Interactions
- Operator, AI agent, or orchestrator queries impact for an artifact ID; the system builds or refreshes the derived one-way graph and returns all transitive upstream parents, downstream dependents, and mapped code/test paths.
- Operator, AI agent, or CI runner queries reverse impact from explicit changed file paths (`--files`) or git diff (`--changed [base]`); the system maps changed files back to owning `pcomp_*` modules, affected `fchain_*` slices, recommended `test_paths`, upstream contracts, and unmapped files. Optional `--format md` and `--junit <path>` render a PR-ready Markdown impact table for CI comments.
- System optionally scans configured source and test files for `@spec <id>` mentions to enrich impact output beyond static path declarations.

## Business Rules & Constraints
- Specification files on disk remain the single source of truth; any graph or coverage index is strictly derived and transparently rebuildable on demand.
- Graph edges are derived solely from one-way child-to-parent specification references and component/chain path declarations; parent artifacts never store reverse links.
- Graph queries support lock-free concurrent reads so multiple agents or worktrees never contend on shared write locks.
- Missing `@spec` comments in code or test files are never treated as errors; code mentions are strictly opportunistic signals.

## System Acceptance Criteria
- [ ] Querying impact on any artifact ID returns transitive upstream ancestors, downstream dependents, and mapped code and test file paths.
- [ ] Reverse impact via `--files` or `--changed [base]` maps files to owning `pcomp_*`, `fchain_*`, `test_paths`, and upstream contracts. Optional `--format md` and `--junit <path>` output a PR-ready Markdown summary.
- [ ] Optional `@spec <id>` mentions in source or test files appear in impact results when present, while files without annotations produce zero errors.
- [ ] Multiple concurrent impact queries run against the same workspace with lock-free reads and sub-100ms response times on typical projects.
