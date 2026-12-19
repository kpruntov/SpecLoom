---
id: pcomp_005
type: physical_component
title: In-Memory Graph and Impact Controller
status: agreed
agreed_hash: 102cdf66ae428201b2ee49eae2cdcaf7e0d30af8d75771c06b4b26896bde70d6
pcomp_type: behavioral
component_role: controller
realizes:
  - lcomp_004
runtime_stack:
  - node_esm_20
  - typescript_5
code_paths:
  - src/controllers/graph_controller.ts
interfaces:
  - build_trace_graph
  - compute_impact
  - compute_files_impact
  - list_git_changed_files
  - compute_coverage_gaps
  - compute_stale_children
  - compute_dependency_waves
depends_on:
  - pcomp_003
  - pcomp_004
tags:
  - graph
  - impact_analysis
  - in_memory
---

## Physical Boundary & Runtime
Constructs directed one-way specification graphs in memory on demand, computes transitive blast radius, and reports advisory coverage gaps.

## Concrete Interfaces & Contracts
Exposes `build_trace_graph`, `compute_impact(id)`, `compute_files_impact(files)`, `list_git_changed_files(base_ref?)`, `compute_coverage_gaps()`, `compute_stale_children()`, and `compute_dependency_waves()` returning deterministic ancestor, dependent, reverse changed-file impact, stale agreed child, topological behavioral `pcomp` build waves, mapped path, and optional mention records. `compute_coverage_gaps()` emits `missing_test_file` only for `verified` chains and suppresses `uncovered_operational_capability` when all `operational_activities` of an `oc_*` are covered by `external_realizations`.

## Key Technical Decisions
Uses pure on-demand in-memory adjacency maps instead of persistent databases. Rebuilds in roughly 10 to 30ms for typical repositories, avoids stale caches, and remains 100% lock-free for concurrent workers.

## Deployment & Code Mapping
Owns `src/controllers/graph_controller.ts`. Packaged into `dist/controllers/` inside `pcomp_009`.
