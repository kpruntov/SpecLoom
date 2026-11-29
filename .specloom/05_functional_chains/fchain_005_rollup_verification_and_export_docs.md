---
id: fchain_005
type: functional_chain
title: Roll Up Chain Verification and Export Stakeholder Documentation
status: agreed
agreed_hash: 30274318f7f832502172562b38e82056e2de1067fdbc1e2aecda835ef8d31a14
refinement_stage: physical_refined
realizes:
  - sc_005
  - sc_007
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
  - lcomp_004
  - lcomp_006
physical_components:
  - pcomp_001
  - pcomp_003
  - pcomp_004
  - pcomp_005
  - pcomp_007
test_paths:
  - tests/fchain_005_rollup_and_export.test.ts
tags:
  - verification
  - reporting
  - documentation
---

## Flow Objective & Trigger
Runs when an operator or pipeline requests verification readiness or documentation export. Evaluates chain test mappings, rolls up readiness to operational acceptance checks, and exports consolidated Markdown.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant human_operator
    participant pcomp_001 as pcomp_001_cli_adapter
    participant pcomp_007 as pcomp_007_report_controller
    participant pcomp_005 as pcomp_005_graph_controller
    participant pcomp_004 as pcomp_004_validation_controller
    participant pcomp_003 as pcomp_003_workspace_store
    human_operator->>pcomp_001: cli_export
    pcomp_001->>pcomp_007: export_stakeholder_report
    pcomp_007->>pcomp_004: parse_all_artifacts
    pcomp_004->>pcomp_003: read_spec_files
    pcomp_003-->>pcomp_004: raw_spec_files
    pcomp_004-->>pcomp_007: parsed_artifacts
    pcomp_007->>pcomp_005: build_trace_graph
    pcomp_005-->>pcomp_007: trace_graph
    pcomp_007->>pcomp_003: scan_repo_paths
    pcomp_003-->>pcomp_007: existing_test_paths
    pcomp_007->>pcomp_007: compute_readiness_rollup
    pcomp_007->>pcomp_003: write_spec_file
    pcomp_003-->>pcomp_007: report_written
    pcomp_007-->>pcomp_001: export_summary
    pcomp_001-->>human_operator: formatted_report_result
```

## Verification Criteria
- [ ] `compute_readiness_rollup` aggregates `refinement_stage` and mapped `test_paths` status under each `sc_*` and `oc_*`.
- [ ] `export_stakeholder_report` compiles all five Arcadia phases in order and preserves embedded Mermaid diagrams.
- [ ] Operational `## Mission Acceptance Checks` appear alongside rolled-up chain verification readiness in the exported report.
- [ ] Missing `test_paths` on a `physical_refined` chain appear as readiness warnings in status and export outputs.
