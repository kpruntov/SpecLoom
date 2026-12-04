---
id: lcomp_003
type: logical_component
title: Artifact Validation and Handshake Engine
status: agreed
agreed_hash: abf2d2e034bee6d4637eb056b760a42b9a973036dad2557e649cde109a31f2f7
component_role: controller
realizes:
  - sc_001
  - sc_002
  - sc_009
logical_functions:
  - initialize_or_upgrade_workspace_assets
  - parse_artifact_frontmatter_and_sections
  - validate_schemas_and_reference_integrity
  - compute_canonical_hash_and_detect_drift
  - record_human_handshake
logical_interfaces:
  - workspace_lifecycle_port
  - artifact_validation_port
  - handshake_control_port
exchanges_with:
  - lcomp_001
  - lcomp_002
  - lcomp_004
  - lcomp_005
  - lcomp_006
  - lcomp_007
tags:
  - controller
  - validation
  - handshake
---

## Logical Responsibility & Boundary
Governs workspace initialization, non-destructive asset upgrades, structured document parsing, schema/reference validation, deterministic canonical hashing, drift detection, and human handshake transitions.

## Allocated Logical Functions
- `initialize_or_upgrade_workspace_assets`: Scaffolds phase folders and refreshes schemas/skills without overwriting user specifications.
- `parse_artifact_frontmatter_and_sections`: Extracts structured metadata and Markdown sections into normalized artifact records.
- `validate_schemas_and_reference_integrity`: Checks schema compliance, duplicate IDs, and broken reference targets.
- `compute_canonical_hash_and_detect_drift`: Computes canonical hashes (excluding status metadata) and flags modified baselines.
- `record_human_handshake`: Transitions eligible artifacts to `agreed` with their canonical hash recorded.

## Logical Exchanges & Domain Concepts
Exposes `workspace_lifecycle_port`, `artifact_validation_port`, and `handshake_control_port` to `lcomp_001` and peer controllers; reads/writes specification assets through `lcomp_002` and delegates coverage checks to `lcomp_004`.

## Design Rationale & Cohesion
Parsing, schema integrity, and handshake state share the same canonical artifact model, making them naturally cohesive inside one validation and governance controller.
