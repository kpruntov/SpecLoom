---
id: pcomp_007
type: physical_component
title: Verification Rollup and Report Controller
status: agreed
agreed_hash: f00575bd68f79a48cd4ac65947ffacf5eb77ac43b0476605874f806a9298f34d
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
- `compute_readiness_rollup()` computes capability readiness including `external_only` detection on operational capabilities.
- `collect_open_decisions()` aggregates structured `open_decisions` across all valid artifacts.
- `compute_delivery_progress()` combines topological `depends_on` waves, `code_paths`/`test_paths` presence, and optional `.specloom/progress.yaml` state and notes.
- `build_visualization_graph()` builds the typed overview graph directly from live `pcomp_004` (`validate_workspace`, `parse_all_artifacts`) and `pcomp_005` (`build_trace_graph`, `compute_coverage_gaps`, `compute_stale_children`) results plus `open_decisions`, and attaches `deliveryState` and `deliveryNote` to `pcomp`/`fchain` nodes.
- `export_stakeholder_report(options?)` supports `md` (default), `html`, `json`, and `all` formats, injecting escaped graph JSON into bundled `assets/specviz/template.html` and copying `assets/specviz/vendor/` beside the HTML output. Bundled `assets/specviz/template.html` renders Traceability, Coverage, Delivery, an interactive C4 Architecture tab (PCOMP/LCOMP with hover summaries, sticky deep-dive side panel, and pan/zoom), and How it works guidance.

## Key Technical Decisions
Reuses live validation, hashing, and graph controllers for visualization data rather than duplicating a YAML parser or hasher. Copies bundled MIT-licensed `marked` and `mermaid` assets beside exported HTML for offline use.

## Deployment & Code Mapping
Owns `src/controllers/report_controller.ts` and `src/controllers/viz_graph_builder.ts`. Packaged into `dist/controllers/` inside `pcomp_009`.
