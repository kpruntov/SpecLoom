---
id: fchain_006
type: functional_chain
title: Onboard Brownfield Slice and Upgrade Workspace Assets
status: agreed
agreed_hash: 6eb7486e4e704c233dd808c61de5f5929dfee9e00bc7a900f9c4d28c1dfbedf3
refinement_stage: physical_refined
realizes:
  - sc_008
  - sc_009
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
  - lcomp_007
physical_components:
  - pcomp_001
  - pcomp_002
  - pcomp_003
  - pcomp_004
  - pcomp_008
  - pcomp_009
test_paths:
  - tests/fchain_006_brownfield_and_upgrade.test.ts
tags:
  - brownfield
  - onboarding
  - upgrade
---

## Flow Objective & Trigger
Runs when an operator or AI agent drafts an incremental slice on an existing codebase or upgrades workspace schemas and skills non-destructively.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant ai_coding_agent
    participant pcomp_001 as pcomp_001_cli_adapter
    participant pcomp_002 as pcomp_002_mcp_server
    participant pcomp_008 as pcomp_008_brownfield_controller
    participant pcomp_004 as pcomp_004_validation_controller
    participant pcomp_003 as pcomp_003_workspace_store
    ai_coding_agent->>pcomp_001: cli_onboard
    pcomp_001->>pcomp_008: onboard_target_slice
    pcomp_008->>pcomp_003: scan_repo_paths
    pcomp_003-->>pcomp_008: discovered_code_and_test_paths
    pcomp_008->>pcomp_004: upgrade_workspace
    pcomp_004->>pcomp_003: load_bundled_schemas
    pcomp_003-->>pcomp_004: bundled_schemas
    pcomp_004->>pcomp_003: load_bundled_skills
    pcomp_003-->>pcomp_004: bundled_skills
    pcomp_004-->>pcomp_008: upgraded_assets_summary
    pcomp_008->>pcomp_003: write_spec_file
    pcomp_003-->>pcomp_008: drafted_slice_files
    pcomp_008-->>pcomp_001: onboarding_summary
    pcomp_001-->>ai_coding_agent: drafted_slice_output
    ai_coding_agent->>pcomp_002: specloom_onboard
    pcomp_002->>pcomp_008: onboard_target_slice
    pcomp_008-->>pcomp_002: onboarding_summary
    pcomp_002-->>ai_coding_agent: structured_onboard_json
```

## Verification Criteria
- [ ] `onboard_target_slice` scans only specified directories, detects `runtime_stack` and `component_role`, and scaffolds draft slice files pre-populated with discovered `code_paths` and `test_paths`.
- [ ] Onboarding writes zero modifications to existing application source files.
- [ ] `upgrade_workspace` refreshes `schemas/`, `.agents/skills/` (and legacy `skills/` when present), `AGENTS.md`, `.github/agents/specloom.agent.md`, and detected or requested `--harness` files without overwriting `.specloom/` artifacts.
- [ ] Partially modeled brownfield workspaces pass default `validate_workspace` checks with advisory coverage insights only.
