---
id: fchain_001
type: functional_chain
title: Initialize Workspace and Validate Specification Integrity
status: agreed
agreed_hash: 84732b2a21b034b5d041658bf8c022e3c4edfe11ee9685bbcd3d16d74c41e02d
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
    participant ai_coding_agent
    participant pcomp_001 as pcomp_001_cli_adapter
    participant pcomp_002 as pcomp_002_mcp_server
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
    ai_coding_agent->>pcomp_002: specloom_check
    pcomp_002->>pcomp_004: validate_workspace
    pcomp_004-->>pcomp_002: validation_report
    pcomp_002-->>ai_coding_agent: structured_validation_json
```

## Verification Criteria
- [ ] Calling `init_workspace` creates five `.specloom/` phase folders, `.specloom/overview.md`, `schemas/`, `.agents/skills/`, `AGENTS.md`, and `.github/agents/specloom.agent.md` idempotently without overwriting specs.
- [ ] Calling `validate_workspace` rejects malformed YAML frontmatter, duplicate IDs, broken references, invalid `.specloom/progress.yaml` (`invalid_progress_file`, `broken_progress_reference`), and illegal BCE edges across all `sequenceDiagram` blocks using effective `pcomp` roles.
- [ ] Advisory coverage gaps appear as warnings in default mode and fail under `--strict`, while dual-level refinement, sequence message-name, `exchanges_with`, and `progress_missing_files` advisories remain non-blocking.
- [ ] Passing `--lint` runs `lint_workspace` to report checklist counts outside 3–5, sentences above 25 words, and `.specloom/terms.yaml` term violations as non-blocking advisories.
- [ ] Both `cli_check` and `specloom_check` return identical structured validation results.
