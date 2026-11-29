---
id: pcomp_005
type: physical_component
title: In-Memory Graph and Impact Controller
status: agreed
agreed_hash: 335e1b8253fd7fed94a80c214348b65f6e950e1ee7e05b74938b8445e45ca1e1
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
  - compute_coverage_gaps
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
Exposes `build_trace_graph`, `compute_impact(id)`, and `compute_coverage_gaps()` returning deterministic ancestor, dependent, mapped path, and optional mention records.

## Key Technical Decisions
Uses pure on-demand in-memory adjacency maps instead of persistent databases. Rebuilds in roughly 10 to 30ms for typical repositories, avoids stale caches, and remains 100% lock-free for concurrent workers.

## Deployment & Code Mapping
Owns `src/controllers/graph_controller.ts`. Packaged into `dist/controllers/` inside `pcomp_009`.
