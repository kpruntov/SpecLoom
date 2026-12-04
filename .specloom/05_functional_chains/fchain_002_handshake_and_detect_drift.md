---
id: fchain_002
type: functional_chain
title: Record Human Handshake and Detect Baseline Drift
status: agreed
agreed_hash: b629ccd90024c9936741ac8654ce4cb1dbb1d3fb4db1da01bba0429bd52239dd
refinement_stage: physical_refined
realizes:
  - sc_002
  - sc_001
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
  - lcomp_004
physical_components:
  - pcomp_001
  - pcomp_003
  - pcomp_004
  - pcomp_005
test_paths:
  - tests/fchain_002_handshake_and_drift.test.ts
tags:
  - handshake
  - drift_detection
  - governance
---

## Flow Objective & Trigger
Runs when an operator signs off on a draft or modified baseline or checks workspace drift. Computes canonical SHA-256 hashes, updates `agreed` state, and flags post-handshake edits.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant human_operator
    participant pcomp_001 as pcomp_001_cli_adapter
    participant pcomp_004 as pcomp_004_validation_controller
    participant pcomp_005 as pcomp_005_graph_controller
    participant pcomp_003 as pcomp_003_workspace_store
    human_operator->>pcomp_001: cli_handshake
    pcomp_001->>pcomp_004: handshake_artifacts
    pcomp_004->>pcomp_003: read_spec_files
    pcomp_003-->>pcomp_004: artifact_files
    pcomp_004->>pcomp_004: compute_canonical_hash
    pcomp_004->>pcomp_003: write_spec_file
    pcomp_003-->>pcomp_004: write_confirmed
    pcomp_004-->>pcomp_001: handshake_delta_summary
    pcomp_001->>pcomp_005: compute_stale_children
    pcomp_005-->>pcomp_001: stale_agreed_children
    pcomp_001-->>human_operator: formatted_status_output
```

## Verification Criteria
- [ ] Handshaking a draft artifact computes `compute_canonical_hash` excluding `status` and `agreed_hash` and sets `status: agreed`.
- [ ] Editing an agreed artifact detects `modified` drift automatically and reports agreed downstream children as stale via `compute_stale_children`.
- [ ] Re-handshaking a modified artifact refreshes `agreed_hash` and restores `status: agreed` without altering unrelated files.
- [ ] Running `handshake_artifacts` with `dry_run` returns matching IDs without disk writes, and invalid `--phase` values throw with valid options listed.
- [ ] Multi-artifact CLI handshakes prompt for confirmation unless `--yes` is passed, and canonical hashes match identically across normalized line endings.
