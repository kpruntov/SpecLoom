import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import {
  compute_coverage_gaps,
  compute_dependency_waves,
} from '../src/controllers/graph_controller.js';
import {
  collect_open_decisions,
  compute_delivery_progress,
  compute_readiness_rollup,
  export_stakeholder_report,
  parse_junit_xml,
} from '../src/controllers/report_controller.js';
import {
  handshake_artifacts,
  init_workspace,
  validate_workspace,
} from '../src/controllers/validation_controller.js';
import { build_visualization_graph } from '../src/controllers/viz_graph_builder.js';
import {
  format_delivery_progress,
  format_status_summary,
} from '../src/interfaces/formatters.js';
import { execute_mcp_tool } from '../src/interfaces/mcp_server.js';

const temp_dirs: string[] = [];

function make_temp_dir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'specloom_fc005_'));
  temp_dirs.push(dir);
  return dir;
}

afterEach(() => {
  while (temp_dirs.length > 0) {
    rmSync(temp_dirs.pop()!, { recursive: true, force: true });
  }
});

describe('fchain_005: Roll up chain verification and export stakeholder documentation', () => {
  it('rolls up readiness from functional chains to system and operational capabilities', () => {
    const repo_root = resolve(process.cwd());
    const rollup = compute_readiness_rollup(repo_root);

    expect(rollup.functional_chains).toHaveLength(6);
    expect(rollup.system_capabilities).toHaveLength(9);
    expect(rollup.operational_capabilities).toHaveLength(6);

    for (const oc of rollup.operational_capabilities) {
      expect(oc.mission_checks?.length).toBeGreaterThanOrEqual(3);
      expect(oc.total_chain_count).toBeGreaterThan(0);
    }
  });

  it('exports deterministic Markdown across all five Arcadia phases preserving Mermaid diagrams', () => {
    const repo_root = resolve(process.cwd());
    const temp_ws = make_temp_dir();
    cpSync(join(repo_root, '.specloom'), join(temp_ws, '.specloom'), { recursive: true });
    const out_a = join(temp_ws, 'docs', 'report_a.md');
    const out_b = join(temp_ws, 'docs', 'report_b.md');

    const res_a = export_stakeholder_report(temp_ws, 'docs/report_a.md');
    const res_b = export_stakeholder_report(temp_ws, 'docs/report_b.md');

    const text_a = readFileSync(out_a, 'utf8');
    const text_b = readFileSync(out_b, 'utf8');
    expect(res_a.markdown).toBe(text_a);
    expect(res_b.markdown).toBe(text_b);
    expect(text_a).toBe(text_b);
    expect(text_a).toContain('## Mission Acceptance Summary');
    expect(text_a).toContain('Chains With Test Files');
    expect(text_a).toContain('## 1. Operational Capabilities (6)');
    expect(text_a).toContain('## 5. Functional Chains (6)');
    expect(text_a).toContain('```mermaid');
  });

  it('surfaces missing test_paths in status without spamming check for physical_refined, and flags verified chains in check', () => {
    const root = make_temp_dir();
    init_workspace(root);

    writeFileSync(
      join(root, '.specloom/01_operational_capabilities/oc_001_goal.md'),
      `---
id: oc_001
type: operational_capability
title: Goal Capability
status: draft
agreed_hash: null
operational_actors:
  - developer
operational_activities:
  - ship_feature
---

## Mission & Context
Context.

## Operational Outcome
Outcome.

## Operational Scenarios
1. Ship feature.

## Mission Acceptance Checks
- [ ] Check A.
- [ ] Check B.
- [ ] Check C.

## Operational Constraints & Risks
Constraints.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/02_system_capabilities/sc_001_sys.md'),
      `---
id: sc_001
type: system_capability
title: Sys Capability
status: draft
agreed_hash: null
realizes:
  - oc_001
system_actors:
  - developer
system_functions:
  - do_sys
quality_attributes:
  - reliability
constraints:
  - none
---

## System Purpose & Boundary
Purpose.

## External Interactions
- Developer runs command.

## Business Rules & Constraints
- Reliable.

## System Acceptance Criteria
- [ ] Criterion one.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/03_logical_architecture/lcomp_001_core.md'),
      `---
id: lcomp_001
type: logical_component
title: Core Logic
status: draft
agreed_hash: null
component_role: controller
realizes:
  - sc_001
logical_functions:
  - do_work
logical_interfaces:
  - work_port
---

## Logical Responsibility & Boundary
Boundary.

## Allocated Logical Functions
Functions.

## Logical Exchanges & Domain Concepts
Exchanges.

## Design Rationale & Cohesion
Cohesion.
`,
      'utf8',
    );

    const chain_path = join(root, '.specloom/05_functional_chains/fchain_001_missing_test.md');
    const make_chain = (stage: 'physical_refined' | 'verified') => `---
id: fchain_001
type: functional_chain
title: Missing Test Flow
status: draft
agreed_hash: null
refinement_stage: ${stage}
realizes:
  - sc_001
logical_components:
  - lcomp_001
test_paths:
  - tests/does_not_exist.test.ts
---

## Flow Objective & Trigger
Objective.

## End-to-End Sequence
Sequence.

## Verification Criteria
- [ ] Criterion one.
`;

    writeFileSync(chain_path, make_chain('physical_refined'), 'utf8');

    const rollup = compute_readiness_rollup(root);
    expect(rollup.functional_chains[0].ready).toBe(false);
    expect(rollup.functional_chains[0].missing_test_paths).toEqual(['tests/does_not_exist.test.ts']);

    const gaps_refined = compute_coverage_gaps(root);
    expect(gaps_refined.some((g) => g.code === 'missing_test_file')).toBe(false);

    const report_refined = validate_workspace(root, { coverage_gaps: gaps_refined });
    const status_text = format_status_summary(report_refined, rollup);
    expect(status_text).toContain('0/1 chains with test files');
    expect(status_text).toContain('Missing Test Files:');
    expect(status_text).toContain('fchain_001 (physical_refined): tests/does_not_exist.test.ts');

    writeFileSync(chain_path, make_chain('verified'), 'utf8');
    const gaps_verified = compute_coverage_gaps(root);
    expect(gaps_verified.some((g) => g.code === 'missing_test_file')).toBe(true);
  });

  it('tracks external_realizations on OCs and groups structured open_decisions by owner', () => {
    const root = make_temp_dir();
    init_workspace(root);

    writeFileSync(
      join(root, '.specloom/01_operational_capabilities/oc_001_external.md'),
      `---
id: oc_001
type: operational_capability
title: External Partner Capability
status: draft
agreed_hash: null
operational_actors:
  - business_partner
operational_activities:
  - declare_purpose
external_realizations:
  - activity: declare_purpose
    actor: holocron_service
open_decisions:
  - id: query_protocol
    owner: holocron_team
    text: Confirm gRPC vs REST query protocol for purpose lookup.
---

## Mission & Context
Context.

## Operational Outcome
Outcome.

## Operational Scenarios
1. Partner declares purpose externally.

## Mission Acceptance Checks
- [ ] Check A.
- [ ] Check B.
- [ ] Check C.

## Operational Constraints & Risks
Constraints.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/02_system_capabilities/sc_001_local.md'),
      `---
id: sc_001
type: system_capability
title: Local Processing
status: draft
agreed_hash: null
system_actors:
  - operator
system_functions:
  - process_event
open_decisions:
  - id: supplier_rule
    owner: platform_team
    text: Decide supplier path validation rule.
  - id: auth_scope
    owner: holocron_team
    text: Confirm token audience claim.
---

## System Purpose & Boundary
Purpose.

## External Interactions
- Operator submits event.

## Business Rules & Constraints
- Deterministic validation.

## System Acceptance Criteria
- [ ] Criterion one.
- [ ] Criterion two.
- [ ] Criterion three.
`,
      'utf8',
    );

    const gaps = compute_coverage_gaps(root);
    expect(gaps.some((g) => g.code === 'uncovered_operational_capability')).toBe(false);

    const report = validate_workspace(root, { coverage_gaps: gaps });
    expect(report.errors).toEqual([]);

    const rollup = compute_readiness_rollup(root);
    expect(rollup.operational_capabilities[0].external_only).toBe(true);
    expect(rollup.operational_capabilities[0].external_realizations).toEqual([
      { activity: 'declare_purpose', actor: 'holocron_service' },
    ]);

    const decisions = collect_open_decisions(root);
    expect(decisions).toHaveLength(3);
    expect(decisions.map((d) => d.owner)).toEqual(['holocron_team', 'holocron_team', 'platform_team']);

    const full_status = format_status_summary(report, rollup, [], decisions);
    expect(full_status).toContain('oc_001 (draft): external_only (realized externally)');
    expect(full_status).toContain('Open Decisions (3, grouped by owner):');

    const decisions_only_text = format_status_summary(report, rollup, [], decisions, {
      decisions_only: true,
    });
    expect(decisions_only_text).toContain('[holocron_team]');
    expect(decisions_only_text).toContain('[platform_team]');
    expect(decisions_only_text).not.toContain('Phases:');

    const mcp_status = execute_mcp_tool('specloom_status', { dir: root });
    expect(mcp_status.is_error).toBe(false);
    expect(JSON.parse(mcp_status.text).open_decisions).toEqual(decisions);
  });

  it('builds live visualization graph and exports offline HTML, JSON, and all formats cleanly', () => {
    const repo_root = resolve(process.cwd());
    const live_graph = build_visualization_graph(repo_root);
    expect(live_graph.phases).toHaveLength(5);
    expect(live_graph.nodes).toHaveLength(37);
    expect(live_graph.stats.errors).toBe(0);
    expect(live_graph.edges.length).toBeGreaterThan(0);

    const temp_ws = make_temp_dir();
    cpSync(join(repo_root, '.specloom'), join(temp_ws, '.specloom'), { recursive: true });
    cpSync(join(repo_root, 'schemas'), join(temp_ws, 'schemas'), { recursive: true });
    cpSync(join(repo_root, 'skills'), join(temp_ws, 'skills'), { recursive: true });
    cpSync(join(repo_root, 'tests'), join(temp_ws, 'tests'), { recursive: true });
    cpSync(join(repo_root, 'src'), join(temp_ws, 'src'), { recursive: true });

    // HTML export defaults to a single standalone offline file (no sibling vendor/ folder)
    const html_res = export_stakeholder_report(temp_ws, { format: 'html' });
    expect(html_res.format).toBe('html');
    expect(html_res.standalone).toBe(true);
    expect(html_res.vendor_path).toBeUndefined();
    expect(html_res.html_path).toBe(join(temp_ws, 'docs', 'specloom_overview.html'));
    expect(existsSync(html_res.html_path!)).toBe(true);
    expect(existsSync(join(temp_ws, 'docs', 'vendor'))).toBe(false);
    const html_text = readFileSync(html_res.html_path!, 'utf8');
    expect(html_text).not.toContain('__GRAPH_JSON__');
    expect(html_text).not.toContain('__INLINE_VENDOR__');
    expect(html_text).toContain('specloom export --format html');
    expect(html_text).toContain('id="vendor-marked"');
    expect(html_text).toContain('id="vendor-mermaid"');
    expect(html_text).toContain('Bundled third-party libraries');
    expect(html_text).toContain('arch-chain-select');
    expect(html_text).toContain('parse_chain_sequence_steps');
    expect(html_text).toContain('all_external_systems');
    expect(html_text).toContain('derive_ext_system_edges');

    // split_vendor opt-out writes sibling vendor/ assets instead of inlining
    const split_res = export_stakeholder_report(temp_ws, {
      format: 'html',
      split_vendor: true,
      out: 'split_out/overview.html',
    });
    expect(split_res.standalone).toBe(false);
    expect(split_res.vendor_path).toBe(join(temp_ws, 'split_out', 'vendor'));
    expect(existsSync(join(temp_ws, 'split_out', 'vendor', 'marked.umd.js'))).toBe(true);
    expect(existsSync(join(temp_ws, 'split_out', 'vendor', 'mermaid.min.js'))).toBe(true);
    expect(existsSync(join(temp_ws, 'split_out', 'vendor', 'LICENSE-marked'))).toBe(true);
    expect(existsSync(join(temp_ws, 'split_out', 'vendor', 'LICENSE-mermaid'))).toBe(true);
    const split_html = readFileSync(split_res.html_path!, 'utf8');
    expect(split_html).not.toContain('id="vendor-mermaid"');
    expect(split_html).not.toContain('__INLINE_VENDOR__');

    // JSON export omits raw body fields
    const json_res = export_stakeholder_report(temp_ws, { format: 'json' });
    expect(json_res.format).toBe('json');
    expect(json_res.json_path).toBe(join(temp_ws, 'docs', 'specloom_graph.json'));
    const json_obj = JSON.parse(readFileSync(json_res.json_path!, 'utf8')) as {
      nodes: { body?: string }[];
    };
    expect(json_obj.nodes).toHaveLength(37);
    expect(json_obj.nodes.every((n) => n.body === undefined)).toBe(true);

    // "all" format with directory --out defaults to standalone HTML (no vendor/)
    const all_res = export_stakeholder_report(temp_ws, { format: 'all', out: 'out_dir' });
    expect(all_res.format).toBe('all');
    expect(all_res.standalone).toBe(true);
    expect(existsSync(join(temp_ws, 'out_dir', 'specloom_report.md'))).toBe(true);
    expect(existsSync(join(temp_ws, 'out_dir', 'specloom_overview.html'))).toBe(true);
    expect(existsSync(join(temp_ws, 'out_dir', 'specloom_graph.json'))).toBe(true);
    expect(existsSync(join(temp_ws, 'out_dir', 'vendor'))).toBe(false);

    // "all" with split_vendor: true writes sibling vendor/
    const all_split_res = export_stakeholder_report(temp_ws, {
      format: 'all',
      out: 'out_dir_split',
      split_vendor: true,
    });
    expect(all_split_res.standalone).toBe(false);
    expect(existsSync(join(temp_ws, 'out_dir_split', 'vendor', 'mermaid.min.js'))).toBe(true);

    // MCP specloom_export defaults to standalone and supports split_vendor
    const mcp_html = execute_mcp_tool('specloom_export', {
      dir: temp_ws,
      format: 'html',
      out: 'mcp_out/overview.html',
    });
    expect(mcp_html.is_error).toBe(false);
    expect(JSON.parse(mcp_html.text).standalone).toBe(true);
    expect(existsSync(join(temp_ws, 'mcp_out', 'overview.html'))).toBe(true);
    expect(existsSync(join(temp_ws, 'mcp_out', 'vendor'))).toBe(false);

    const mcp_split = execute_mcp_tool('specloom_export', {
      dir: temp_ws,
      format: 'html',
      out: 'mcp_split/overview.html',
      split_vendor: true,
    });
    expect(mcp_split.is_error).toBe(false);
    expect(JSON.parse(mcp_split.text).standalone).toBe(false);
    expect(existsSync(join(temp_ws, 'mcp_split', 'vendor', 'marked.umd.js'))).toBe(true);

    const mcp_bad = execute_mcp_tool('specloom_export', { dir: temp_ws, format: 'pdf' });
    expect(mcp_bad.is_error).toBe(true);

    // Live BCE error, open_decisions, and staleChildren surface in build_visualization_graph
    const viz_ws = make_temp_dir();
    init_workspace(viz_ws);
    const oc_path = join(viz_ws, '.specloom/01_operational_capabilities/oc_001_viz.md');
    const sc_path = join(viz_ws, '.specloom/02_system_capabilities/sc_001_viz.md');
    writeFileSync(
      oc_path,
      `---
id: oc_001
type: operational_capability
title: Viz Mission
status: draft
agreed_hash: null
operational_actors:
  - operator
operational_activities:
  - view_graph
open_decisions:
  - id: theme_choice
    owner: ui_team
    text: Confirm default theme tokens.
---

## Mission & Context
Context.

## Operational Outcome
Outcome.

## Operational Scenarios
1. Operator opens overview.

## Mission Acceptance Checks
- [ ] Check A.
- [ ] Check B.
- [ ] Check C.

## Operational Constraints & Risks
Constraints.
`,
      'utf8',
    );
    writeFileSync(
      sc_path,
      `---
id: sc_001
type: system_capability
title: Viz System
status: draft
agreed_hash: null
realizes:
  - oc_001
system_actors:
  - operator
system_functions:
  - export_viz
---

## System Purpose & Boundary
Purpose.

## External Interactions
- Operator runs export.

## Business Rules & Constraints
- Offline assets.

## System Acceptance Criteria
- [ ] Check A.
- [ ] Check B.
- [ ] Check C.
`,
      'utf8',
    );
    handshake_artifacts(viz_ws, { all: true });
    // Modify parent oc_001 to make agreed sc_001 stale
    writeFileSync(oc_path, readFileSync(oc_path, 'utf8').replace('Context.', 'Updated context.'), 'utf8');

    writeFileSync(
      join(viz_ws, '.specloom/03_logical_architecture/lcomp_001_store.md'),
      `---
id: lcomp_001
type: logical_component
title: Store
status: draft
agreed_hash: null
component_role: storage
realizes:
  - sc_001
logical_functions:
  - read_data
logical_interfaces:
  - store_port
---

## Logical Responsibility & Boundary
Boundary.

## Allocated Logical Functions
Functions.

## Logical Exchanges & Domain Concepts
Exchanges.

## Design Rationale & Cohesion
Cohesion.
`,
      'utf8',
    );
    writeFileSync(
      join(viz_ws, '.specloom/05_functional_chains/fchain_001_bad_bce.md'),
      `---
id: fchain_001
type: functional_chain
title: Bad BCE Flow
status: draft
agreed_hash: null
refinement_stage: logical_draft
realizes:
  - sc_001
logical_components:
  - lcomp_001
---

## Flow Objective & Trigger
Objective.

## End-to-End Sequence

\`\`\`mermaid
sequenceDiagram
    participant operator
    participant lcomp_001
    operator->>lcomp_001: read_data
\`\`\`

## Verification Criteria
- [ ] Criterion A.
- [ ] Criterion B.
- [ ] Criterion C.
`,
      'utf8',
    );

    const defect_graph = build_visualization_graph(viz_ws);
    expect(defect_graph.issues.some((i) => i.code === 'bce_connectivity_violation')).toBe(true);
    expect(defect_graph.openDecisions.some((d) => d.text.includes('[theme_choice] (ui_team)'))).toBe(
      true,
    );
    expect(defect_graph.staleChildren.map((s) => s.id)).toEqual(['sc_001']);
  });

  it('computes topological depends_on waves and merges optional .specloom/progress.yaml into status and viz graph', () => {
    const repo_root = resolve(process.cwd());
    const waves = compute_dependency_waves(repo_root);
    const wave_by_id = new Map<string, number>();
    for (const w of waves) {
      for (const id of w.pcomp_ids) wave_by_id.set(id, w.wave);
    }

    // pcomp_003 (Wave 0) -> pcomp_004 -> pcomp_005 -> pcomp_001/pcomp_002
    expect(wave_by_id.get('pcomp_003')).toBe(0);
    expect(wave_by_id.get('pcomp_004')!).toBeGreaterThan(wave_by_id.get('pcomp_003')!);
    expect(wave_by_id.get('pcomp_005')!).toBeGreaterThan(wave_by_id.get('pcomp_004')!);
    expect(wave_by_id.get('pcomp_001')!).toBeGreaterThan(wave_by_id.get('pcomp_005')!);
    expect(wave_by_id.get('pcomp_002')!).toBeGreaterThan(wave_by_id.get('pcomp_005')!);
    expect(wave_by_id.has('pcomp_009')).toBe(false);

    const temp_ws = make_temp_dir();
    cpSync(join(repo_root, '.specloom'), join(temp_ws, '.specloom'), { recursive: true });
    cpSync(join(repo_root, 'schemas'), join(temp_ws, 'schemas'), { recursive: true });
    cpSync(join(repo_root, 'src'), join(temp_ws, 'src'), { recursive: true });
    cpSync(join(repo_root, 'tests'), join(temp_ws, 'tests'), { recursive: true });

    writeFileSync(
      join(temp_ws, '.specloom', 'progress.yaml'),
      `pcomp_003:
  state: implemented
  note: "Store complete"
pcomp_004:
  state: in_progress
  note: "Resuming progress checks"
fchain_001:
  state: verified
`,
      'utf8',
    );

    const summary = compute_delivery_progress(temp_ws);
    expect(summary.has_progress_file).toBe(true);
    expect(summary.pcomp_counts.implemented).toBe(1);
    expect(summary.pcomp_counts.in_progress).toBe(1);
    expect(summary.fchain_counts.verified).toBe(1);

    const pcomp_005 = summary.physical_components.find((p) => p.id === 'pcomp_005')!;
    expect(pcomp_005.blocked_by).toEqual(['pcomp_004']);

    const report = validate_workspace(temp_ws);
    const rollup = compute_readiness_rollup(temp_ws);
    const progress_text = format_status_summary(report, rollup, [], [], {
      progress_only: true,
      delivery_progress: summary,
    });
    expect(progress_text).toContain('Dependency Waves (by pcomp.depends_on):');
    expect(progress_text).toContain('pcomp_004 [in_progress]');
    expect(progress_text).toContain('note: Resuming progress checks');
    expect(progress_text).toContain('blocked_by=[pcomp_004]');

    const default_status_text = format_status_summary(report, rollup, [], [], {
      delivery_progress: summary,
    });
    expect(default_status_text).toContain('Delivery Progress (.specloom/progress.yaml):');
    expect(default_status_text).toContain('pcomp_004 [in_progress]: Resuming progress checks');

    const mcp_status = execute_mcp_tool('specloom_status', { dir: temp_ws });
    expect(mcp_status.is_error).toBe(false);
    expect(JSON.parse(mcp_status.text).delivery_progress.pcomp_counts.implemented).toBe(1);

    const graph = build_visualization_graph(temp_ws);
    const p4_node = graph.nodes.find((n) => n.id === 'pcomp_004')!;
    const f1_node = graph.nodes.find((n) => n.id === 'fchain_001')!;
    expect(p4_node.deliveryState).toBe('in_progress');
    expect(p4_node.deliveryNote).toBe('Resuming progress checks');
    expect(f1_node.deliveryState).toBe('verified');

    expect(graph.project).toBe('SpecLoom');
    expect(graph.overview?.name).toBe('SpecLoom');
    expect(graph.overview?.tagline).toContain('MBSE/Arcadia');
    expect(graph.deliveryProgress.has_progress_file).toBe(true);
    expect(graph.deliveryProgress.waves.length).toBeGreaterThan(0);
    expect(graph.deliveryProgress.pcomp_counts.implemented).toBe(1);
    expect(graph.deliveryProgress.pcomp_counts.in_progress).toBe(1);
    expect(graph.deliveryProgress.fchain_counts.verified).toBe(1);

    const exported = export_stakeholder_report(temp_ws, {
      format: 'html',
      out: 'docs/overview_progress.html',
    });
    const html = readFileSync(exported.html_path!, 'utf8');
    expect(html).toContain('id="project-overview"');
    expect(html).toContain('id="delivery"');
    expect(html).toContain('data-tab="architecture"');
    expect(html).toContain('id="tab-architecture"');
    expect(html).toContain('id="arch-panel"');
    expect(html).toContain('id="arch-tooltip"');
    expect(html).toContain('build_c4_mermaid');
    expect(html).toContain('resolve_mermaid_target');
    expect(html).toContain('id="tab-guide"');
    expect(html).toContain('The Golden Path');
    expect(html).not.toContain('id="tab-faq"');
    expect(html).toContain('flag ${n.deliveryState}');
    expect(html).toContain('Collapse all');
    expect(html).toContain("'details', { class: 'rows delivery-group', open: false }");
    expect(html).not.toContain("'details', { class: 'rows delivery-group', open: true }");
    expect(html).toContain("'Implementation'");
    expect(html).toContain("'Verification'");
    expect(html).not.toContain('of ${n.checks.length} ticked');
    expect(html).toContain('renderDelivery');
    expect(html).toContain('"deliveryProgress"');
    expect(html).toContain('Resuming progress checks');
    expect(html).toContain('MBSE/Arcadia specification');

    const inline_scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    expect(inline_scripts.length).toBeGreaterThan(0);
    const script_body = inline_scripts[inline_scripts.length - 1][1];
    expect(() => new Function(script_body)).not.toThrow();

    const source_file = ts.createSourceFile('specviz.js', script_body, ts.ScriptTarget.ES2022, true);
    const compiler_opts: ts.CompilerOptions = {
      allowJs: true,
      checkJs: true,
      noEmit: true,
      target: ts.ScriptTarget.ES2022,
      lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    };
    const compiler_host = ts.createCompilerHost(compiler_opts);
    const orig_get_source = compiler_host.getSourceFile.bind(compiler_host);
    compiler_host.getSourceFile = (file_name, ...rest) =>
      file_name === 'specviz.js' ? source_file : orig_get_source(file_name, ...rest);
    const program = ts.createProgram(['specviz.js'], compiler_opts, compiler_host);
    const undef_diags = program
      .getSemanticDiagnostics(source_file)
      .filter((d) => d.code === 2304 || d.code === 2552)
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'));
    expect(undef_diags).toEqual([]);

    const exported_md = export_stakeholder_report(temp_ws, {
      format: 'md',
      out: 'docs/report_overview.md',
    });
    const md = readFileSync(exported_md.out_path, 'utf8');
    expect(md).toContain('# SpecLoom — Specification & Acceptance Report');
    expect(md).toContain('## What It Is');
  });

  it('validates optional external_systems on sc_* and surfaces them in viz graph and BCE checks', () => {
    const root = make_temp_dir();
    init_workspace(root);

    writeFileSync(
      join(root, '.specloom/01_operational_capabilities/oc_001_billing.md'),
      `---
id: oc_001
type: operational_capability
title: Collect Payments
status: draft
agreed_hash: null
operational_actors:
  - customer
operational_activities:
  - submit_payment
---

## Mission & Context
Collect customer payments safely.

## Operational Outcome
Payments are settled reliably.

## Operational Scenarios
1. Customer pays via external payment gateway.

## Mission Acceptance Checks
- [ ] Payment is captured cleanly.
- [ ] Declined payment returns clear feedback.
- [ ] Audit record persists.

## Operational Constraints & Risks
External gateway availability.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/02_system_capabilities/sc_001_charge.md'),
      `---
id: sc_001
type: system_capability
title: Charge Payment Method
status: draft
agreed_hash: null
realizes:
  - oc_001
system_actors:
  - customer
external_systems:
  - stripe_api
system_functions:
  - charge_card
---

## System Purpose & Boundary
Processes card charges through Stripe.

## External Interactions
- Customer submits charge request; system calls external stripe_api.

## Business Rules & Constraints
- Never store raw card numbers.

## System Acceptance Criteria
- [ ] Valid charge succeeds via stripe_api.
- [ ] Declined charge returns safe error.
- [ ] Idempotency key prevents duplicate charges.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/03_logical_architecture/lcomp_001_gateway.md'),
      `---
id: lcomp_001
type: logical_component
title: Payment Gateway
status: draft
agreed_hash: null
component_role: interface
realizes:
  - sc_001
logical_functions:
  - charge_card
logical_interfaces:
  - payment_api
---

## Logical Responsibility & Boundary
Exposes payment interface to customers and external stripe_api.

## Allocated Logical Functions
Routes payment charge requests.

## Logical Exchanges & Domain Concepts
Exchanges payment request and charge result.

## Design Rationale & Cohesion
Keeps external boundary isolated.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/05_functional_chains/fchain_001_pay.md'),
      `---
id: fchain_001
type: functional_chain
title: Pay Order Flow
status: draft
agreed_hash: null
refinement_stage: logical_draft
realizes:
  - sc_001
logical_components:
  - lcomp_001
---

## Flow Objective & Trigger
Customer pays for an order.

## End-to-End Sequence

\`\`\`mermaid
sequenceDiagram
    participant customer
    participant lcomp_001
    participant stripe_api
    customer->>lcomp_001: charge_card
    lcomp_001->>stripe_api: create_charge
    stripe_api-->>lcomp_001: charge_result
    lcomp_001-->>customer: payment_status
\`\`\`

## Verification Criteria
- [ ] Valid charge reaches stripe_api.
- [ ] Declined charge returns error.
- [ ] Duplicate charge is prevented.
`,
      'utf8',
    );

    const report = validate_workspace(root);
    expect(report.errors).toEqual([]);

    const graph = build_visualization_graph(root);
    const sc_node = graph.nodes.find((n) => n.id === 'sc_001')!;
    expect(sc_node.externalSystems).toEqual(['stripe_api']);
    expect(sc_node.facets.find((f) => f.label === 'External systems')?.items).toEqual([
      'stripe_api',
    ]);
  });

  it('ingests optional JUnit XML test results into status, rollup, Markdown, JSON, and standalone HTML exports', () => {
    const repo_root = resolve(process.cwd());
    const temp_ws = make_temp_dir();
    cpSync(join(repo_root, '.specloom'), join(temp_ws, '.specloom'), { recursive: true });
    cpSync(join(repo_root, 'schemas'), join(temp_ws, 'schemas'), { recursive: true });
    cpSync(join(repo_root, 'src'), join(temp_ws, 'src'), { recursive: true });
    cpSync(join(repo_root, 'tests'), join(temp_ws, 'tests'), { recursive: true });

    const junit_xml = `<?xml version="1.0" encoding="UTF-8"?>
<testsuites tests="4" failures="1">
  <testsuite name="tests/fchain_005_rollup_and_export.test.ts" tests="2" failures="0">
    <testcase classname="fchain_005" name="exports standalone HTML" />
    <testcase classname="fchain_005" name="rolls up readiness"></testcase>
  </testsuite>
  <testsuite name="tests/fchain_001_init_and_validate.test.ts" tests="2" failures="1">
    <testcase classname="fchain_001" name="validates schemas" />
    <testcase classname="fchain_001" name="rejects broken ref"><failure message="boom">stack</failure></testcase>
  </testsuite>
</testsuites>
`;
    const suites = parse_junit_xml(junit_xml);
    expect(suites).toHaveLength(2);
    expect(suites[0].cases).toHaveLength(2);
    expect(suites[1].cases.filter((c) => c.status === 'failed')).toHaveLength(1);

    const junit_file = join(temp_ws, 'junit.xml');
    writeFileSync(junit_file, junit_xml, 'utf8');

    const rollup = compute_readiness_rollup(temp_ws, { junit_path: 'junit.xml' });
    expect(rollup.junit_summary).toBeDefined();
    expect(rollup.junit_summary!.passed_chains).toBe(1);
    expect(rollup.junit_summary!.failed_chains).toBe(1);
    expect(rollup.junit_summary!.not_run_chains).toBe(4);
    expect(rollup.junit_summary!.passed_cases).toBe(3);
    expect(rollup.junit_summary!.failed_cases).toBe(1);

    const fc5 = rollup.functional_chains.find((c) => c.id === 'fchain_005')!;
    const fc1 = rollup.functional_chains.find((c) => c.id === 'fchain_001')!;
    expect(fc5.junit_result?.status).toBe('passed');
    expect(fc1.junit_result?.status).toBe('failed');

    const report = validate_workspace(temp_ws);
    const delivery_progress = compute_delivery_progress(temp_ws, { junit_path: 'junit.xml' });
    const status_text = format_status_summary(report, rollup, [], [], { delivery_progress });
    expect(status_text).toContain('Test Results (JUnit: junit.xml):');
    expect(status_text).toContain('fchain_001: failed (1/2 passed)');
    expect(status_text).toContain('fchain_005: passed (2/2 passed)');

    const mcp_status = execute_mcp_tool('specloom_status', {
      dir: temp_ws,
      junit_path: 'junit.xml',
    });
    expect(mcp_status.is_error).toBe(false);
    expect(JSON.parse(mcp_status.text).rollup.junit_summary.failed_chains).toBe(1);

    const exported = export_stakeholder_report(temp_ws, {
      format: 'all',
      out: 'junit_out',
      junit_path: 'junit.xml',
    });
    const md = readFileSync(join(temp_ws, 'junit_out', 'specloom_report.md'), 'utf8');
    expect(md).toContain('### JUnit Test Results');
    expect(md).toContain('`failed` | 1/2');
    expect(md).toContain('`passed` | 2/2');

    const graph_json = JSON.parse(
      readFileSync(join(temp_ws, 'junit_out', 'specloom_graph.json'), 'utf8'),
    ) as { junitSummary?: { failed_chains: number } };
    expect(graph_json.junitSummary?.failed_chains).toBe(1);

    const html = readFileSync(exported.html_path!, 'utf8');
    expect(html).toContain('"junitSummary"');
    expect(html).toContain('JUnit Tests');
    expect(html).toContain('junit: ');
  });

  it('surfaces ready_parallel_pcomps and lightweight resolved decision log across status, graph, and HTML', () => {
    const repo_root = resolve(process.cwd());
    const temp_ws = make_temp_dir();
    cpSync(join(repo_root, '.specloom'), join(temp_ws, '.specloom'), { recursive: true });
    cpSync(join(repo_root, 'schemas'), join(temp_ws, 'schemas'), { recursive: true });
    cpSync(join(repo_root, 'src'), join(temp_ws, 'src'), { recursive: true });
    cpSync(join(repo_root, 'tests'), join(temp_ws, 'tests'), { recursive: true });

    // Only pcomp_003 (Wave 0) is implemented; pcomp_004 (Wave 1) is unblocked not_started
    writeFileSync(
      join(temp_ws, '.specloom', 'progress.yaml'),
      `pcomp_003:
  state: implemented
pcomp_004:
  state: not_started
`,
      'utf8',
    );
    const dp = compute_delivery_progress(temp_ws);
    expect(dp.ready_parallel_pcomps).toEqual(['pcomp_004']);
    const progress_text = format_delivery_progress(dp);
    expect(progress_text).toContain('Ready to Build in Parallel (1 unblocked):');
    expect(progress_text).toContain('specloom context pcomp_004 --format md');

    // Add one resolved decision and one unresolved decision on a fresh workspace
    const dec_ws = make_temp_dir();
    init_workspace(dec_ws);
    writeFileSync(
      join(dec_ws, '.specloom/01_operational_capabilities/oc_001_dec.md'),
      `---
id: oc_001
type: operational_capability
title: Decisions Mission
status: draft
agreed_hash: null
operational_actors:
  - owner
operational_activities:
  - decide
open_decisions:
  - id: auth_mode
    owner: security_team
    text: Choose session cookies vs bearer tokens.
    resolution: Use short-lived bearer tokens.
    resolved_at: "2026-12-19"
  - id: retry_policy
    owner: platform_team
    text: Confirm retry backoff window.
---

## Mission & Context
Context.

## Operational Outcome
Outcome.

## Operational Scenarios
1. Team tracks open and resolved decisions.

## Mission Acceptance Checks
- [ ] Decision A logged.
- [ ] Decision B tracked.
- [ ] Export displays both.

## Operational Constraints & Risks
Constraints.
`,
      'utf8',
    );

    const report = validate_workspace(dec_ws);
    expect(report.errors).toEqual([]);
    const decisions = collect_open_decisions(dec_ws);
    expect(decisions).toHaveLength(2);
    const status_dec = format_status_summary(report, compute_readiness_rollup(dec_ws), [], decisions, {
      decisions_only: true,
    });
    expect(status_dec).toContain('Open Decisions (1, grouped by owner):');
    expect(status_dec).toContain('retry_policy');
    expect(status_dec).toContain('Resolved Decisions (1):');
    expect(status_dec).toContain('Resolution: Use short-lived bearer tokens.');

    const graph = build_visualization_graph(dec_ws);
    expect(graph.openDecisions).toHaveLength(1);
    expect(graph.openDecisions[0].text).toContain('retry_policy');
    expect(graph.resolvedDecisions).toEqual([
      {
        id: 'oc_001',
        decisionId: 'auth_mode',
        owner: 'security_team',
        text: 'Choose session cookies vs bearer tokens.',
        resolution: 'Use short-lived bearer tokens.',
        resolvedAt: '2026-12-19',
      },
    ]);

    const exp = export_stakeholder_report(dec_ws, { format: 'html', out: 'dec/overview.html' });
    const html = readFileSync(exp.html_path!, 'utf8');
    expect(html).toContain('Ready to build in parallel:');
    expect(html).toContain('Resolved decisions (');
    expect(html).toContain('Use short-lived bearer tokens.');
  });
});
