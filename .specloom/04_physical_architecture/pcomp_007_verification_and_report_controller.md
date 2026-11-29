---
id: pcomp_007
type: physical_component
title: Verification Rollup and Report Controller
status: agreed
agreed_hash: d3fad5cd7abbeb232af5194c079acb181aeedb07e65179a88acb478badb10ccf
pcomp_type: behavioral
component_role: controller
realizes:
  - lcomp_006
runtime_stack:
  - node_esm_20
  - typescript_5
code_paths:
  - src/controllers/report_controller.ts
interfaces:
  - compute_readiness_rollup
  - export_stakeholder_report
depends_on:
  - pcomp_003
  - pcomp_004
  - pcomp_005
tags:
  - verification
  - reporting
  - controller
---

## Physical Boundary & Runtime
Aggregates functional chain refinement and test-path status to parent capabilities, and generates consolidated Markdown documentation and acceptance reports.

## Concrete Interfaces & Contracts
Exposes `compute_readiness_rollup()` and `export_stakeholder_report(out_path)` returning structured readiness metrics and deterministic Markdown report content.

## Key Technical Decisions
Generates Markdown directly from parsed `.specloom/` files without external template engines. Preserves embedded Mermaid diagrams and rolls up chain verification alongside operational `## Mission Acceptance Checks`.

## Deployment & Code Mapping
Owns `src/controllers/report_controller.ts`. Packaged into `dist/controllers/` inside `pcomp_009`.
