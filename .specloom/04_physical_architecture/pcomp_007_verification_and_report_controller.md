---
id: pcomp_007
type: physical_component
title: Verification Rollup and Report Controller
status: agreed
agreed_hash: 31c0ea27b66be81d201dc1f1cbe167cd016cf368093bb77c86fbae6b1496295d
pcomp_type: behavioral
component_role: controller
realizes:
  - lcomp_006
runtime_stack:
  - node_esm_20
  - typescript_5
code_paths:
  - src/controllers/report_controller.ts
  - src/controllers/viz_graph_builder.ts
interfaces:
  - compute_readiness_rollup
  - collect_open_decisions
  - compute_delivery_progress
  - parse_junit_xml
  - build_visualization_graph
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
Aggregates functional chain refinement and test-path status to parent capabilities, builds overview graphs from live controller state, and generates Markdown, JSON, and offline HTML documentation exports.

## Concrete Interfaces & Contracts
- `compute_readiness_rollup(options?)` computes capability readiness including `external_only` detection on operational capabilities and optional `junit_path` test results.
- `parse_junit_xml()` parses standard JUnit XML reports with zero external dependencies and maps pass/fail/skipped/not_run results to functional chains.
- `collect_open_decisions()` aggregates structured `open_decisions` (including optional `resolution` and `resolved_at`) across all valid artifacts.
- `compute_delivery_progress(options?)` combines topological `depends_on` waves, `ready_parallel_pcomps` (unblocked `not_started` modules), `code_paths`/`test_paths` presence, optional `.specloom/progress.yaml` state and notes, and optional `junit_path` results.
- `build_visualization_graph(options?)` builds the typed overview graph directly from live `pcomp_004` (`validate_workspace`, `parse_all_artifacts`) and `pcomp_005` (`build_trace_graph`, `compute_coverage_gaps`, `compute_stale_children`) results plus `open_decisions` (separating unresolved `openDecisions` from `resolvedDecisions`), attaches `deliveryState` and `deliveryNote` to `pcomp`/`fchain` nodes, surfaces optional `externalSystems` on `sc` nodes, and attaches optional `junitResult`/`junitSummary` when `junit_path` is provided.
- `export_stakeholder_report(options?)` supports `md` (default), `html`, `json`, and `all` formats (plus optional `junit_path`), injecting escaped graph JSON into bundled `assets/specviz/template.html`. HTML export defaults to a single standalone file with lazily loaded inline `marked` and `mermaid` assets (preserving MIT license notices); passing `split_vendor: true` writes sibling `vendor/` assets instead. Bundled `assets/specviz/template.html` renders Traceability, Coverage, Delivery, an interactive C4 Architecture tab (PCOMP/LCOMP with hover summaries, sticky deep-dive side panel, pan/zoom, Functional Chain flow overlay, and separate Human Actors vs. External Systems), and How it works guidance.

## Key Technical Decisions
Reuses live validation, hashing, and graph controllers for visualization data rather than duplicating a YAML parser or hasher. Copies bundled MIT-licensed `marked` and `mermaid` assets beside exported HTML for offline use.

## Deployment & Code Mapping
Owns `src/controllers/report_controller.ts` and `src/controllers/viz_graph_builder.ts`. Packaged into `dist/controllers/` inside `pcomp_009`.
