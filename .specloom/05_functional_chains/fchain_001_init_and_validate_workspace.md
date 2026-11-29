---
id: fchain_001
type: functional_chain
title: Initialize Workspace and Validate Specification Integrity
status: agreed
agreed_hash: 7b1d23864c7adfc9fe302c8ddc54a30f8f06bd02e8b7534adc819dba66666606
refinement_stage: physical_refined
realizes:
  - sc_001
  - sc_006
  - sc_009
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
  - lcomp_004
physical_components:
  - pcomp_001
  - pcomp_002
  - pcomp_003
  - pcomp_004
  - pcomp_005
test_paths:
  - tests/fchain_001_init_and_validate.test.ts
tags:
  - workspace
  - validation
  - lifecycle
---

## Flow Objective & Trigger
Runs when an operator or agent invokes workspace initialization or specification validation. Scaffolds missing directories idempotently, checks schemas and references, and reports advisory coverage gaps.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant human_operator
    participant pcomp_001 as pcomp_001_cli_adapter
    participant pcomp_004 as pcomp_004_validation_controller
    participant pcomp_005 as pcomp_005_graph_controller
    participant pcomp_003 as pcomp_003_workspace_store
    human_operator->>pcomp_001: cli_check
    pcomp_001->>pcomp_004: validate_workspace
    pcomp_004->>pcomp_003: read_spec_files
    pcomp_003-->>pcomp_004: spec_markdown_files
    pcomp_004->>pcomp_003: load_bundled_schemas
    pcomp_003-->>pcomp_004: json_schemas
    pcomp_004->>pcomp_005: compute_coverage_gaps
    pcomp_005-->>pcomp_004: advisory_gap_list
    pcomp_004-->>pcomp_001: validation_report
    pcomp_001-->>human_operator: formatted_output_and_exit_code
```

## Verification Criteria
- [ ] Calling `init_workspace` creates all five `.specloom/` phase folders, `schemas/`, and `skills/` idempotently without overwriting existing specifications.
- [ ] Calling `validate_workspace` rejects malformed YAML frontmatter, duplicate IDs, and broken references with file-level error paths.
- [ ] Advisory coverage gaps appear as warnings in default mode and cause a failure exit code in strict mode.
- [ ] Both `cli_check` and `specloom_check` return identical structured validation results.
