---
id: lcomp_004
type: logical_component
title: Derived Trace Graph Engine
status: agreed
agreed_hash: 515334fedd398a25490805653f1a2633c3436912ed56c1c6d6ad672c15bfe29c
component_role: controller
realizes:
  - sc_003
  - sc_001
logical_functions:
  - build_derived_one_way_graph
  - index_optional_code_mentions
  - compute_transitive_impact_radius
  - evaluate_advisory_coverage_gaps
logical_interfaces:
  - graph_query_port
  - impact_analysis_port
  - coverage_insight_port
exchanges_with:
  - lcomp_001
  - lcomp_002
  - lcomp_003
  - lcomp_005
  - lcomp_006
tags:
  - controller
  - graph
  - impact_analysis
---

## Logical Responsibility & Boundary
Derives the one-way dependency graph from parsed artifacts, mapped code/test paths, and optional code trace mentions, powering transitive blast-radius queries and advisory coverage insights.

## Allocated Logical Functions
- `build_derived_one_way_graph`: Constructs directed child-to-parent and component-to-chain relationships from parsed artifacts.
- `index_optional_code_mentions`: Collects opportunistic specification mentions from repository source and test files when present.
- `compute_transitive_impact_radius`: Traverses upstream ancestors, downstream dependents, and mapped file paths from a target ID.
- `evaluate_advisory_coverage_gaps`: Identifies unlinked capabilities or chains lacking physical refinement/tests without altering artifacts.

## Logical Exchanges & Domain Concepts
Exposes `graph_query_port`, `impact_analysis_port`, and `coverage_insight_port` to `lcomp_001`, `lcomp_003`, `lcomp_005`, and `lcomp_006`; consumes parsed artifacts from `lcomp_003` and optional repository reads from `lcomp_002`.

## Design Rationale & Cohesion
Separating graph traversal and coverage calculation from document validation keeps read-only query paths fast, composable, and reusable across impact, slicing, and reporting flows.
