---
id: sc_009
type: system_capability
title: Install, Deliver, and Upgrade SpecLoom Cleanly Across Environments
status: agreed
agreed_hash: 44d4310343d051a2835c9866c8a4c7d796baf5c7672dbbb3e7d8997981fcd00c
realizes:
  - oc_004
  - oc_001
system_actors:
  - human_operator
  - ai_coding_agent
  - ci_runner
system_functions:
  - run_via_npx_without_install
  - install_via_npm_package_manager
  - upgrade_workspace_schemas_and_skills
  - publish_minimal_distribution_package
quality_attributes:
  - zero_native_build_friction
  - cross_platform_compatibility
  - non_destructive_upgrades
constraints:
  - npx_node_esm_distribution
  - semver_v6_package_continuity
  - clean_tarball_excluding_archives
tags:
  - installation
  - delivery
  - packaging
  - upgrade
---

## System Purpose & Boundary
Provides zero-friction installation, `npx` execution, clean package distribution, and safe in-place upgrades across developer machines, AI coding environments, and CI runners without native compilation toolchains.

## External Interactions
- Operator, AI agent, or CI runner executes SpecLoom directly via `npx` or installs it via `npm` (local or global) on supported Node.js ESM runtimes.
- Operator runs `upgrade` in an existing project; the system refreshes bundled schemas and portable skills without altering user specification files in `.specloom/`.

## Business Rules & Constraints
- Distributed as a pure Node.js ESM package on the `6.0.0` major semver release line so existing package consumers experience clear upgrade continuity.
- CLI help, README, and docs use unified `SpecLoom` branding matching the `6.x` package version without conflicting `"2.0"` labels, and document working portable MCP commands (`npx -y -p specloom specloom-mcp --dir <path>` and global `specloom-mcp`).
- Published distribution tarballs include only runtime executables, schemas, and portable skills—excluding archived legacy directories (`specloom_v1/`), test fixtures, and internal repository specifications.
- Package installation and execution must succeed across Linux, macOS, and Windows without requiring C/C++ compilers or native binary rebuilds.

## System Acceptance Criteria
- [ ] Running via `npx` or installing via `npm` succeeds across Linux, macOS, and Windows with zero native compilation steps.
- [ ] Packed npm tarball contains only runtime deliverables, schemas, and portable skills while excluding archived legacy folders and repository-local specs.
- [ ] Running `upgrade` inside a workspace updates bundled schemas and skills non-destructively while preserving all user specification files in `.specloom/`.
- [ ] Package metadata, CLI help, and README follow the `6.x` `SpecLoom` branding consistently and document working `npx -y -p specloom specloom-mcp` invocation.
