import { basename } from 'node:path';
import {
  type artifact_type,
  type parsed_artifact,
  type viz_graph_edge,
  type viz_graph_issue,
  type viz_graph_node,
  type viz_graph_payload,
} from '../domain/types.js';
import { path_exists } from '../storage/workspace_store.js';
import {
  compute_coverage_gaps,
  compute_stale_children,
  is_oc_fully_external,
} from './graph_controller.js';
import { parse_all_artifacts, validate_workspace } from './validation_controller.js';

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

/**
 * Builds the resolved interactive overview graph directly from live SpecLoom validation,
 * graph, coverage, stale-children, and open-decisions engines.
 */
export function build_visualization_graph(workspace_root: string): viz_graph_payload {
  const coverage_gaps = compute_coverage_gaps(workspace_root);
  const report = validate_workspace(workspace_root, { coverage_gaps });
  const stale_children = compute_stale_children(workspace_root);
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

    const structured_decisions = (artifact.frontmatter.open_decisions ?? []).map((dec) => ({
      section: `frontmatter (${dec.owner})`,
      text: `[${dec.id}] (${dec.owner}) ${dec.text}`,
    }));
    const combined_decisions = [...structured_decisions, ...body_info.open_decisions];

    const declared_status = artifact.frontmatter.status ?? 'draft';
    const drifted = declared_status === 'agreed' && artifact.effective_status === 'modified';
    const actor_field = actor_field_by_type[artifact.type];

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
    project: basename(workspace_root),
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
    staleChildren: stale_children,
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
