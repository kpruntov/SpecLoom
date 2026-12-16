---
id: sc_007
type: system_capability
title: Export Consolidated Stakeholder Documentation and Acceptance Reports
status: agreed
agreed_hash: c4c9b8af91778aa113734128ca9171214d562387c8c67c7cf7a552d2da7ad1ba
realizes:
  - oc_001
  - oc_003
system_actors:
  - human_operator
  - ci_runner
system_functions:
  - compile_unified_specification_report
  - render_coverage_and_handshake_tables
  - preserve_embedded_mermaid_diagrams
  - emit_mission_acceptance_summary
  - render_interactive_html_overview
  - export_resolved_graph_json
quality_attributes:
  - deterministic_markdown_output
  - readable_outside_ide
  - offline_html_overview
constraints:
  - single_source_of_truth_from_spec_files
  - no_manual_doc_duplication
tags:
  - documentation
  - reporting
  - acceptance
---

## System Purpose & Boundary
Compiles specification files into Markdown reports, resolved graph JSON, and offline interactive HTML overviews for reviewers outside coding tools.

## External Interactions
- Operator or CI invokes `export` with `md` (default), `html`, `json`, or `all`. The system writes `docs/specloom_report.md`, `docs/specloom_overview.html` with sibling `vendor/`, and `docs/specloom_graph.json`.

## Business Rules & Constraints
- Reports and graph exports derive strictly from `.specloom/` files and live validation, graph, coverage, drift, and open-decisions engines.
- Interactive HTML overviews copy bundled MIT-licensed `marked` and `mermaid` assets beside the HTML file so everything works completely offline.
- Resolved graph JSON exports omit raw Markdown bodies while interactive HTML overviews embed them safely for client-side reading.
- When `.specloom/progress.yaml` exists, HTML and JSON exports surface delivery `state` and `note` on `pcomp_*` and `fchain_*` nodes.
- Interactive HTML overviews include an Architecture C4 component view (at PCOMP and LCOMP levels) with pan/zoom navigation, hover executive summaries, and a sticky engineering deep-dive side panel.

## System Acceptance Criteria
- [ ] Default export (`--format md`) compiles a deterministic Markdown summary across all five Arcadia phases with preserved Mermaid diagrams.
- [ ] Passing `--format html` writes an interactive offline HTML overview with sibling `vendor/` assets for Markdown and Mermaid rendering.
- [ ] Passing `--format json` or `--format all` emits resolved graph JSON derived from live SpecLoom validation and graph controllers.
- [ ] When `.specloom/progress.yaml` exists, HTML and JSON exports surface delivery `state` and `note` on `pcomp_*` and `fchain_*` nodes.
- [ ] Mission acceptance sections group each operational capability's `## Mission Acceptance Checks` alongside rolled-up functional chain test-file coverage.
- [ ] The HTML overview provides an interactive Architecture tab rendering Mermaid C4 component diagrams (PCOMP and LCOMP) with hover summaries, clickable engineering deep-dive side panel, and mouse pan/zoom.
