---
id: fchain_003
type: functional_chain
title: Build Derived Graph and Compute Change Blast Radius
status: agreed
agreed_hash: d80bbc4bf730e784404e39b8bf0ee268ef2df41df19e468689ef9ab030897961
refinement_stage: physical_refined
realizes:
  - sc_003
  - sc_006
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
  - lcomp_004
physical_components:
  - pcomp_002
  - pcomp_003
  - pcomp_004
  - pcomp_005
test_paths:
  - tests/fchain_003_compute_impact.test.ts
tags:
  - graph
  - impact_analysis
  - traceability
---

## Flow Objective & Trigger
Runs when an agent or operator queries change impact for an artifact identifier. Builds the in-memory one-way graph, checks optional `@spec` mentions, and returns the blast radius.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant ai_coding_agent
    participant pcomp_002 as pcomp_002_mcp_server
    participant pcomp_005 as pcomp_005_graph_controller
    participant pcomp_004 as pcomp_004_validation_controller
    participant pcomp_003 as pcomp_003_workspace_store
    ai_coding_agent->>pcomp_002: specloom_impact
    pcomp_002->>pcomp_005: compute_impact
    pcomp_005->>pcomp_004: parse_all_artifacts
    pcomp_004->>pcomp_003: read_spec_files
    pcomp_003-->>pcomp_004: raw_spec_files
    pcomp_004-->>pcomp_005: parsed_artifacts
    pcomp_005->>pcomp_003: scan_optional_spec_mentions
    pcomp_003-->>pcomp_005: optional_mention_paths
    pcomp_005-->>pcomp_002: impact_blast_radius
    pcomp_002-->>ai_coding_agent: structured_impact_json
```

## Verification Criteria
- [ ] Calling `compute_impact` on an operational or system capability returns all transitive downstream components, chains, `code_paths`, and `test_paths`.
- [ ] Calling `compute_files_impact` (or `list_git_changed_files`) maps changed files to owning `pcomp_*`, `fchain_*`, `test_paths`, upstream contracts, and unmapped files. Optional `--format md` (with JUnit results) outputs PR-ready Markdown.
- [ ] Optional `@spec <id>` comments in repository source or test files appear in impact results without failing when absent.
- [ ] Graph construction runs strictly in memory with zero lock files or database writes.
- [ ] Parallel `specloom_impact` tool invocations execute concurrently with deterministic outputs.
