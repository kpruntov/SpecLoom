import { existsSync, readFileSync } from 'node:fs';
import { basename, isAbsolute, resolve } from 'node:path';
import {
  type artifact_type,
  type delivery_progress_summary,
  type fchain_delivery_state,
  type fchain_delivery_status,
  type junit_chain_result,
  type junit_chain_status,
  type junit_summary,
  type parsed_artifact,
  type pcomp_delivery_state,
  type pcomp_delivery_status,
  type viz_graph_edge,
  type viz_graph_issue,
  type viz_graph_node,
  type viz_graph_payload,
} from '../domain/types.js';
import { path_exists } from '../storage/workspace_store.js';
import {
  build_trace_graph,
  compute_coverage_gaps,
  compute_dependency_waves,
  compute_stale_children,
  is_oc_fully_external,
} from './graph_controller.js';
import {
  load_progress_file,
  load_project_overview,
  parse_all_artifacts,
  validate_workspace,
} from './validation_controller.js';

const phase_definitions: {
  key: string;
  type: artifact_type;
  dir: string;
  label: string;
  index: number;
}[] = [
  { key: 'oc', type: 'operational_capability', dir: '01_operational_capabilities', label: 'Operational capabilities', index: 0 },
  { key: 'sc', type: 'system_capability', dir: '02_system_capabilities', label: 'System capabilities', index: 1 },
  { key: 'lcomp', type: 'logical_component', dir: '03_logical_architecture', label: 'Logical components', index: 2 },
  { key: 'pcomp', type: 'physical_component', dir: '04_physical_architecture', label: 'Physical components', index: 3 },
  { key: 'fchain', type: 'functional_chain', dir: '05_functional_chains', label: 'Functional chains', index: 4 },
];

const phase_by_type = new Map(phase_definitions.map((phase) => [phase.type, phase]));

const reference_specs: Record<
  artifact_type,
  { field: keyof parsed_artifact['frontmatter']; kind: string; target: artifact_type }[]
> = {
  operational_capability: [],
  system_capability: [{ field: 'realizes', kind: 'realizes', target: 'operational_capability' }],
  logical_component: [
    { field: 'realizes', kind: 'realizes', target: 'system_capability' },
    { field: 'exchanges_with', kind: 'exchanges', target: 'logical_component' },
  ],
  physical_component: [
    { field: 'realizes', kind: 'realizes', target: 'logical_component' },
    { field: 'hosts', kind: 'hosts', target: 'physical_component' },
    { field: 'depends_on', kind: 'depends_on', target: 'physical_component' },
  ],
  functional_chain: [
    { field: 'realizes', kind: 'realizes', target: 'system_capability' },
    { field: 'logical_components', kind: 'exercises', target: 'logical_component' },
    { field: 'physical_components', kind: 'executes', target: 'physical_component' },
  ],
};

const lineage_kinds = new Set(['realizes', 'exercises', 'executes']);

const facet_fields: Record<
  artifact_type,
  [string, keyof parsed_artifact['frontmatter']][]
> = {
  operational_capability: [
    ['Actors', 'operational_actors'],
    ['Activities', 'operational_activities'],
  ],
  system_capability: [
    ['Actors', 'system_actors'],
    ['External systems', 'external_systems'],
    ['Functions', 'system_functions'],
    ['Quality attributes', 'quality_attributes'],
    ['Constraints', 'constraints'],
  ],
  logical_component: [
    ['Role', 'component_role'],
    ['Functions', 'logical_functions'],
    ['Interfaces', 'logical_interfaces'],
  ],
  physical_component: [
    ['Type', 'pcomp_type'],
    ['Role', 'component_role'],
    ['Runtime stack', 'runtime_stack'],
    ['Interfaces', 'interfaces'],
    ['Code paths', 'code_paths'],
  ],
  functional_chain: [
    ['Stage', 'refinement_stage'],
    ['Test paths', 'test_paths'],
  ],
};

const actor_field_by_type: Partial<Record<artifact_type, 'operational_actors' | 'system_actors'>> = {
  operational_capability: 'operational_actors',
  system_capability: 'system_actors',
};

const id_mention_pattern = /\b(?:oc|sc|lcomp|pcomp|fchain)_\d{3}\b/g;

function to_string_list(value: unknown): string[] {
  if (value == null) return [];
  return Array.isArray(value) ? value.map(String) : [String(value)];
}

function clip_text(text: string, max_len: number): string {
  return text.length > max_len ? `${text.slice(0, max_len - 1).trimEnd()}…` : text;
}

function strip_bullet_prefix(line: string): string {
  return line.replace(/^\s*(?:[-*]|\d+\.)\s+(?:\[[ xX]\]\s+)?/, '').trim();
}

function analyse_body_for_viz(body: string, self_id: string): {
  summary: string;
  checks: { done: boolean; text: string }[];
  open_decisions: { section: string | null; text: string }[];
  mentions: Map<string, string>;
  diagrams: number;
} {
  const checks: { done: boolean; text: string }[] = [];
  const open_decisions: { section: string | null; text: string }[] = [];
  const mentions = new Map<string, string>();
  let current_section: string | null = null;
  let in_fence = false;

  for (const line of body.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      in_fence = !in_fence;
      continue;
    }
    if (in_fence) continue;

    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading) {
      current_section = heading[1];
      continue;
    }

    const check_match = line.match(/^\s*-\s+\[( |x|X)\]\s+(.*)$/);
    if (check_match) {
      checks.push({ done: check_match[1] !== ' ', text: check_match[2].trim() });
    }
    if (/open decision/i.test(line)) {
      open_decisions.push({ section: current_section, text: strip_bullet_prefix(line) });
    }
    for (const id of new Set(line.match(id_mention_pattern) ?? [])) {
      if (id !== self_id && !mentions.has(id)) {
        mentions.set(id, clip_text(strip_bullet_prefix(line), 220));
      }
    }
  }

  const first_section = body.split(/^##\s+.*$/m)[1] ?? body;
  const paragraph = first_section.split(/\r?\n\s*\r?\n/).map((p) => p.trim()).find(Boolean) ?? '';
  const diagrams = (body.match(/^```mermaid\b/gm) ?? []).length;

  return {
    summary: clip_text(paragraph.replace(/\s*\r?\n\s*/g, ' '), 420),
    checks,
    open_decisions,
    mentions,
    diagrams,
  };
}

function reach_transitive(
  start_id: string,
  adjacency: Map<string, string[]>,
  nodes: Map<string, viz_graph_node>,
): string[] {
  const seen = new Set<string>();
  const stack = [...(adjacency.get(start_id) ?? [])];
  while (stack.length > 0) {
    const next = stack.pop()!;
    if (seen.has(next)) continue;
    seen.add(next);
    for (const neighbor of adjacency.get(next) ?? []) {
      stack.push(neighbor);
    }
  }
  return [...seen]
    .map((id) => nodes.get(id))
    .filter((n): n is viz_graph_node => Boolean(n))
    .sort((a, b) => a.phaseIndex - b.phaseIndex || a.id.localeCompare(b.id))
    .map((n) => n.id);
}

function empty_pcomp_counts(): Record<pcomp_delivery_state, number> {
  return {
    not_started: 0,
    in_progress: 0,
    implemented: 0,
  };
}

function empty_fchain_counts(): Record<fchain_delivery_state, number> {
  return {
    not_started: 0,
    in_progress: 0,
    verified: 0,
  };
}

export interface parsed_junit_case {
  classname: string;
  name: string;
  file?: string;
  status: 'passed' | 'failed' | 'skipped';
}

export interface parsed_junit_suite {
  name: string;
  file?: string;
  cases: parsed_junit_case[];
}

function decode_xml_attr(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function get_xml_attr(attrs: string, name: string): string | undefined {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`);
  const m = attrs.match(re);
  if (!m) return undefined;
  return decode_xml_attr(m[1] ?? m[2] ?? '');
}

/**
 * Parses standard JUnit XML reports (<testsuites> or bare <testsuite>) with zero dependencies.
 */
export function parse_junit_xml(xml_content: string): parsed_junit_suite[] {
  const suites: parsed_junit_suite[] = [];
  const suite_re = /<testsuite\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testsuite>)/gi;

  for (const suite_match of xml_content.matchAll(suite_re)) {
    const suite_attrs = suite_match[1] ?? '';
    const suite_body = suite_match[2] ?? '';
    const suite_name = get_xml_attr(suite_attrs, 'name') ?? '';
    const suite_file = get_xml_attr(suite_attrs, 'file');
    const cases: parsed_junit_case[] = [];

    const case_re = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/gi;
    for (const case_match of suite_body.matchAll(case_re)) {
      const case_attrs = case_match[1] ?? '';
      const case_body = case_match[2] ?? '';
      const status: parsed_junit_case['status'] =
        /<(?:failure|error)\b/i.test(case_body)
          ? 'failed'
          : /<skipped\b/i.test(case_body)
            ? 'skipped'
            : 'passed';
      cases.push({
        classname: get_xml_attr(case_attrs, 'classname') ?? '',
        name: get_xml_attr(case_attrs, 'name') ?? '',
        file: get_xml_attr(case_attrs, 'file') ?? suite_file,
        status,
      });
    }

    if (cases.length === 0) {
      const tests = Number.parseInt(get_xml_attr(suite_attrs, 'tests') ?? '0', 10) || 0;
      const failures = Number.parseInt(get_xml_attr(suite_attrs, 'failures') ?? '0', 10) || 0;
      const errors = Number.parseInt(get_xml_attr(suite_attrs, 'errors') ?? '0', 10) || 0;
      const skipped = Number.parseInt(get_xml_attr(suite_attrs, 'skipped') ?? '0', 10) || 0;
      const failed = failures + errors;
      const passed = Math.max(0, tests - failed - skipped);
      for (let i = 0; i < passed; i += 1) {
        cases.push({ classname: suite_name, name: `case_${i + 1}`, file: suite_file, status: 'passed' });
      }
      for (let i = 0; i < failed; i += 1) {
        cases.push({ classname: suite_name, name: `failure_${i + 1}`, file: suite_file, status: 'failed' });
      }
      for (let i = 0; i < skipped; i += 1) {
        cases.push({ classname: suite_name, name: `skipped_${i + 1}`, file: suite_file, status: 'skipped' });
      }
    }

    suites.push({ name: suite_name, file: suite_file, cases });
  }

  return suites;
}

function norm_junit_path(value: string): string {
  return value.trim().replace(/\\/g, '/').replace(/^\.\//, '');
}

/**
 * Evaluates a JUnit XML report against workspace functional chains and returns per-chain results and summary counts.
 */
export function evaluate_junit_results(
  workspace_root: string,
  junit_path: string,
  chains: { id: string; test_paths: string[] }[],
): { by_chain: Map<string, junit_chain_result>; summary: junit_summary } {
  const full_path = isAbsolute(junit_path) ? junit_path : resolve(workspace_root, junit_path);
  if (!existsSync(full_path)) {
    throw new Error(`JUnit XML file not found: "${junit_path}"`);
  }
  const xml = readFileSync(full_path, 'utf8');
  const suites = parse_junit_xml(xml);
  const by_chain = new Map<string, junit_chain_result>();

  let passed_chains = 0;
  let failed_chains = 0;
  let skipped_chains = 0;
  let not_run_chains = 0;
  let total_cases = 0;
  let passed_cases = 0;
  let failed_cases = 0;
  let skipped_cases = 0;

  for (const chain of chains) {
    const norm_tests = chain.test_paths.map(norm_junit_path).filter(Boolean);
    const matches_chain = (suite: parsed_junit_suite, tc: parsed_junit_case): boolean => {
      const candidates = [tc.file ?? '', suite.file ?? '', suite.name, tc.classname, tc.name]
        .filter(Boolean)
        .map(norm_junit_path);
      if (candidates.some((c) => c.includes(chain.id))) return true;
      for (const tp of norm_tests) {
        const tp_base = basename(tp);
        if (candidates.some((c) => c === tp || c.endsWith(`/${tp}`) || c.endsWith(`/${tp_base}`) || c === tp_base)) {
          return true;
        }
      }
      return false;
    };

    let total = 0;
    let passed = 0;
    let failed = 0;
    let skipped = 0;
    for (const suite of suites) {
      for (const tc of suite.cases) {
        if (!matches_chain(suite, tc)) continue;
        total += 1;
        if (tc.status === 'passed') passed += 1;
        else if (tc.status === 'failed') failed += 1;
        else skipped += 1;
      }
    }

    const status: junit_chain_status =
      total === 0
        ? 'not_run'
        : failed > 0
          ? 'failed'
          : passed === 0 && skipped > 0
            ? 'skipped'
            : 'passed';

    if (status === 'passed') passed_chains += 1;
    else if (status === 'failed') failed_chains += 1;
    else if (status === 'skipped') skipped_chains += 1;
    else not_run_chains += 1;

    total_cases += total;
    passed_cases += passed;
    failed_cases += failed;
    skipped_cases += skipped;

    by_chain.set(chain.id, {
      fchain_id: chain.id,
      status,
      total,
      passed,
      failed,
      skipped,
    });
  }

  return {
    by_chain,
    summary: {
      file: junit_path,
      total_chains: chains.length,
      passed_chains,
      failed_chains,
      skipped_chains,
      not_run_chains,
      total_cases,
      passed_cases,
      failed_cases,
      skipped_cases,
    },
  };
}

/**
 * Computes delivery progress combining topological `depends_on` waves,
 * on-disk `code_paths`/`test_paths` presence, optional `.specloom/progress.yaml`,
 * and optional JUnit XML test results.
 */
export function compute_delivery_progress(
  workspace_root: string,
  options?: { junit_path?: string },
): delivery_progress_summary {
  const graph = build_trace_graph(workspace_root);
  const waves = compute_dependency_waves(workspace_root);
  const progress_file = load_progress_file(workspace_root);

  const wave_by_pcomp = new Map<string, number>();
  for (const w of waves) {
    for (const pid of w.pcomp_ids) {
      wave_by_pcomp.set(pid, w.wave);
    }
  }

  const pcomp_counts = empty_pcomp_counts();
  const fchain_counts = empty_fchain_counts();
  const pcomp_by_id = new Map<string, pcomp_delivery_status>();
  const physical_components: pcomp_delivery_status[] = [];

  const behavioral_pcomps = Object.values(graph.artifact_by_id)
    .filter((a) => a.type === 'physical_component' && a.frontmatter.pcomp_type !== 'node')
    .sort((a, b) => a.id.localeCompare(b.id));

  for (const artifact of behavioral_pcomps) {
    const code_paths = [...(artifact.frontmatter.code_paths ?? [])];
    const missing_code_paths = code_paths.filter((cp) => !path_exists(workspace_root, cp));
    const entry = progress_file.entries[artifact.id];
    const state: pcomp_delivery_state =
      entry?.state === 'in_progress' || entry?.state === 'implemented' ? entry.state : 'not_started';
    pcomp_counts[state] += 1;

    const behavioral_deps = (artifact.frontmatter.depends_on ?? []).filter((dep_id) => {
      const dep_art = graph.artifact_by_id[dep_id];
      return dep_art?.type === 'physical_component' && dep_art.frontmatter.pcomp_type !== 'node';
    });

    const record: pcomp_delivery_status = {
      id: artifact.id,
      title: artifact.title,
      wave: wave_by_pcomp.get(artifact.id) ?? 0,
      state,
      ...(entry?.note ? { note: entry.note } : {}),
      code_paths,
      missing_code_paths,
      depends_on: behavioral_deps,
      blocked_by: [],
    };
    pcomp_by_id.set(artifact.id, record);
    physical_components.push(record);
  }

  const is_pcomp_ready = (pcomp: pcomp_delivery_status): boolean =>
    progress_file.exists
      ? pcomp.state === 'implemented'
      : pcomp.code_paths.length > 0 && pcomp.missing_code_paths.length === 0;

  for (const pcomp of physical_components) {
    pcomp.blocked_by = pcomp.depends_on.filter((dep_id) => {
      const dep = pcomp_by_id.get(dep_id);
      return dep ? !is_pcomp_ready(dep) : false;
    });
  }

  physical_components.sort((a, b) => a.wave - b.wave || a.id.localeCompare(b.id));

  const functional_chains: fchain_delivery_status[] = [];
  const fchain_artifacts = Object.values(graph.artifact_by_id)
    .filter((a) => a.type === 'functional_chain')
    .sort((a, b) => a.id.localeCompare(b.id));

  for (const artifact of fchain_artifacts) {
    const stage = artifact.frontmatter.refinement_stage ?? 'logical_draft';
    const test_paths = [...(artifact.frontmatter.test_paths ?? [])];
    const missing_test_paths = test_paths.filter((tp) => !path_exists(workspace_root, tp));
    const entry = progress_file.entries[artifact.id];
    const state: fchain_delivery_state =
      entry?.state === 'in_progress' || entry?.state === 'verified'
        ? entry.state
        : entry?.state === 'not_started'
          ? 'not_started'
          : stage === 'verified'
            ? 'verified'
            : 'not_started';
    fchain_counts[state] += 1;

    const pcomps = [...(artifact.frontmatter.physical_components ?? [])];
    const blocked_by = pcomps.filter((pid) => {
      const pcomp = pcomp_by_id.get(pid);
      return pcomp ? !is_pcomp_ready(pcomp) : false;
    });

    functional_chains.push({
      id: artifact.id,
      title: artifact.title,
      refinement_stage: stage,
      state,
      ...(entry?.note ? { note: entry.note } : {}),
      test_paths,
      missing_test_paths,
      physical_components: pcomps,
      blocked_by,
    });
  }

  const junit = options?.junit_path
    ? evaluate_junit_results(
        workspace_root,
        options.junit_path,
        functional_chains.map((fc) => ({ id: fc.id, test_paths: fc.test_paths })),
      )
    : undefined;
  if (junit) {
    for (const fc of functional_chains) {
      const jr = junit.by_chain.get(fc.id);
      if (jr) fc.junit_result = jr;
    }
  }

  const ready_parallel_pcomps = physical_components
    .filter((p) => p.state === 'not_started' && p.blocked_by.length === 0)
    .map((p) => p.id);

  return {
    has_progress_file: progress_file.exists,
    waves,
    ready_parallel_pcomps,
    physical_components,
    functional_chains,
    pcomp_counts,
    fchain_counts,
    ...(junit ? { junit_summary: junit.summary } : {}),
  };
}

/**
 * Builds the resolved interactive overview graph directly from live SpecLoom validation,
 * graph, coverage, stale-children, open-decisions, and optional JUnit XML engines.
 */
export function build_visualization_graph(
  workspace_root: string,
  options?: { junit_path?: string },
): viz_graph_payload {
  const coverage_gaps = compute_coverage_gaps(workspace_root);
  const report = validate_workspace(workspace_root, { coverage_gaps });
  const stale_children = compute_stale_children(workspace_root);
  const progress_file = load_progress_file(workspace_root);
  const overview = load_project_overview(workspace_root);
  const delivery_progress = compute_delivery_progress(workspace_root, options);
  const junit_by_chain = new Map(
    delivery_progress.functional_chains
      .filter((fc) => fc.junit_result)
      .map((fc) => [fc.id, fc.junit_result!]),
  );
  const artifacts = parse_all_artifacts(workspace_root);

  const issues: viz_graph_issue[] = [];
  for (const err of report.errors) {
    issues.push({
      severity: 'error',
      code: err.code,
      id: err.artifact_id ?? null,
      message: err.message,
    });
  }
  for (const adv of report.advisories) {
    issues.push({
      severity: 'warning',
      code: adv.code,
      id: adv.artifact_id ?? null,
      message: adv.message,
    });
  }

  const nodes = new Map<string, viz_graph_node>();
  const artifact_by_id = new Map<string, parsed_artifact>();
  const mentions_by_id = new Map<string, Map<string, string>>();
  const resolved_decisions: NonNullable<viz_graph_payload['resolvedDecisions']> = [];

  for (const artifact of artifacts) {
    if (artifact.parse_error) continue;
    const phase = phase_by_type.get(artifact.type);
    if (!phase || !artifact.id || nodes.has(artifact.id)) continue;

    artifact_by_id.set(artifact.id, artifact);
    const body_info = analyse_body_for_viz(artifact.body, artifact.id);
    mentions_by_id.set(artifact.id, body_info.mentions);

    const facets = (facet_fields[artifact.type] ?? [])
      .map(([label, field]) => ({ label, items: to_string_list(artifact.frontmatter[field]) }))
      .filter((f) => f.items.length > 0);

    if (
      artifact.type === 'operational_capability' &&
      (artifact.frontmatter.external_realizations ?? []).length > 0
    ) {
      facets.push({
        label: 'External realizations',
        items: (artifact.frontmatter.external_realizations ?? []).map(
          (ext) => `${ext.activity} -> ${ext.actor}`,
        ),
      });
    }

    const all_structured = artifact.frontmatter.open_decisions ?? [];
    const structured_decisions = all_structured
      .filter((dec) => !dec.resolution)
      .map((dec) => ({
        section: `frontmatter (${dec.owner})`,
        text: `[${dec.id}] (${dec.owner}) ${dec.text}`,
      }));
    for (const dec of all_structured) {
      if (dec.resolution) {
        resolved_decisions.push({
          id: artifact.id,
          decisionId: dec.id,
          owner: dec.owner,
          text: dec.text,
          resolution: dec.resolution,
          ...(dec.resolved_at ? { resolvedAt: dec.resolved_at } : {}),
        });
      }
    }
    const combined_decisions = [...structured_decisions, ...body_info.open_decisions];

    const declared_status = artifact.frontmatter.status ?? 'draft';
    const drifted = declared_status === 'agreed' && artifact.effective_status === 'modified';
    const actor_field = actor_field_by_type[artifact.type];
    const progress_entry = progress_file.entries[artifact.id];
    const delivery_state_value =
      progress_entry?.state ??
      (artifact.type === 'functional_chain' &&
      artifact.frontmatter.refinement_stage === 'verified'
        ? 'verified'
        : undefined);

    nodes.set(artifact.id, {
      id: artifact.id,
      type: artifact.type,
      phase: phase.key,
      phaseIndex: phase.index,
      title: artifact.title || artifact.id,
      status: artifact.effective_status,
      declaredStatus: declared_status,
      drifted,
      file: artifact.relative_path,
      tags: to_string_list(artifact.frontmatter.tags),
      actors: actor_field ? to_string_list(artifact.frontmatter[actor_field]) : [],
      ...(artifact.type === 'system_capability' &&
      (artifact.frontmatter.external_systems ?? []).length > 0
        ? { externalSystems: to_string_list(artifact.frontmatter.external_systems) }
        : {}),
      facets,
      summary: body_info.summary,
      body: artifact.body.trim(),
      diagrams: body_info.diagrams,
      checks: body_info.checks,
      openDecisions: combined_decisions,
      upstream: [],
      downstream: [],
      gaps: [],
      missingTests: [],
      ...(delivery_state_value ? { deliveryState: delivery_state_value } : {}),
      ...(progress_entry?.note ? { deliveryNote: progress_entry.note } : {}),
      ...(artifact.type === 'functional_chain' && junit_by_chain.has(artifact.id)
        ? { junitResult: junit_by_chain.get(artifact.id)! }
        : {}),
    });
  }

  const edges: viz_graph_edge[] = [];
  for (const [id, node] of nodes) {
    const artifact = artifact_by_id.get(id)!;
    for (const ref of reference_specs[node.type] ?? []) {
      for (const target of to_string_list(artifact.frontmatter[ref.field])) {
        const other = nodes.get(target);
        if (target !== id && other && other.type === ref.target) {
          edges.push({ from: id, to: target, kind: ref.kind });
        }
      }
    }
    for (const [target, snippet] of mentions_by_id.get(id) ?? []) {
      if (nodes.has(target)) {
        edges.push({ from: id, to: target, kind: 'mentions', snippet });
      } else {
        issues.push({
          severity: 'warning',
          code: 'prose_broken_reference',
          id,
          message: `${id} mentions ${target} in its text, but ${target} does not exist`,
        });
      }
    }
  }

  // Deduplicate prose mentions where a structural edge already connects the same pair
  const linked = new Set(
    edges
      .filter((e) => e.kind !== 'mentions')
      .flatMap((e) => [`${e.from}>${e.to}`, `${e.to}>${e.from}`]),
  );
  for (let i = edges.length - 1; i >= 0; i -= 1) {
    if (edges[i].kind === 'mentions' && linked.has(`${edges[i].from}>${edges[i].to}`)) {
      edges.splice(i, 1);
    }
  }

  const lineage_edges = edges.filter((e) => lineage_kinds.has(e.kind));
  const up = new Map<string, string[]>();
  const down = new Map<string, string[]>();
  for (const edge of lineage_edges) {
    up.set(edge.from, [...(up.get(edge.from) ?? []), edge.to]);
    down.set(edge.to, [...(down.get(edge.to) ?? []), edge.from]);
  }
  for (const node of nodes.values()) {
    node.upstream = reach_transitive(node.id, up, nodes);
    node.downstream = reach_transitive(node.id, down, nodes);
  }

  // Attach gaps from live coverage logic plus missing test files for all functional chains
  const realized_by = (id: string, phase_key: string) =>
    lineage_edges.some((e) => e.to === id && nodes.get(e.from)?.phase === phase_key);

  const recorded_missing_tests = new Set<string>();
  for (const gap of coverage_gaps) {
    issues.push({
      severity: 'gap',
      code: gap.code,
      id: gap.artifact_id,
      message: gap.message,
    });
    if (gap.code === 'missing_test_file') {
      recorded_missing_tests.add(`${gap.artifact_id}|${gap.message}`);
    }
  }

  for (const node of nodes.values()) {
    const artifact = artifact_by_id.get(node.id)!;
    if (node.phase === 'oc' && !realized_by(node.id, 'sc') && !is_oc_fully_external(artifact)) {
      node.gaps.push('sc');
    }
    if (node.phase === 'sc') {
      if (!realized_by(node.id, 'lcomp')) node.gaps.push('lcomp');
      if (!realized_by(node.id, 'fchain')) node.gaps.push('fchain');
    }
    if (node.phase === 'lcomp' && !realized_by(node.id, 'pcomp')) {
      node.gaps.push('pcomp');
    }
    if (node.phase === 'fchain') {
      const missing = to_string_list(artifact.frontmatter.test_paths).filter(
        (tp) => !path_exists(workspace_root, tp),
      );
      node.missingTests = missing;
      for (const tp of missing) {
        const msg = `${node.id} references missing test file "${tp}"`;
        if (!recorded_missing_tests.has(`${node.id}|${msg}`)) {
          issues.push({
            severity: 'gap',
            code: 'missing_test_file',
            id: node.id,
            message: msg,
          });
        }
      }
    }
  }

  const sorted_nodes = [...nodes.values()].sort(
    (a, b) => a.phaseIndex - b.phaseIndex || a.id.localeCompare(b.id),
  );
  const count_nodes = (pred: (n: viz_graph_node) => boolean) => sorted_nodes.filter(pred).length;
  const count_issues = (severity: viz_graph_issue['severity']) =>
    issues.filter((i) => i.severity === severity).length;

  return {
    project: overview?.name || basename(workspace_root),
    ...(overview ? { overview } : {}),
    generatedAt: new Date().toISOString(),
    phases: phase_definitions.map((phase) => ({
      key: phase.key,
      type: phase.type,
      label: phase.label,
      count: count_nodes((n) => n.phase === phase.key),
    })),
    nodes: sorted_nodes,
    edges,
    issues,
    openDecisions: sorted_nodes.flatMap((n) =>
      n.openDecisions.map((d) => ({ id: n.id, section: d.section, text: d.text })),
    ),
    ...(resolved_decisions.length > 0
      ? {
          resolvedDecisions: resolved_decisions.sort(
            (a, b) => a.owner.localeCompare(b.owner) || a.id.localeCompare(b.id) || a.decisionId.localeCompare(b.decisionId),
          ),
        }
      : {}),
    staleChildren: stale_children,
    deliveryProgress: delivery_progress,
    ...(delivery_progress.junit_summary ? { junitSummary: delivery_progress.junit_summary } : {}),
    stats: {
      artifacts: sorted_nodes.length,
      agreed: count_nodes((n) => n.status === 'agreed'),
      draft: count_nodes((n) => n.status === 'draft'),
      modified: count_nodes((n) => n.status === 'modified'),
      errors: count_issues('error'),
      warnings: count_issues('warning'),
      gaps: count_issues('gap'),
    },
  };
}
