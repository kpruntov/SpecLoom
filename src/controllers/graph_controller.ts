import { execFileSync } from 'node:child_process';
import {
  type artifact_type,
  type coverage_gap,
  type dependency_wave,
  type file_impact_report,
  type impact_report,
  type parsed_artifact,
  type stale_child_entry,
  type trace_graph,
} from '../domain/types.js';
import { path_exists, scan_optional_spec_mentions } from '../storage/workspace_store.js';
import { parse_all_artifacts } from './validation_controller.js';

function add_edge(
  parents_of: Record<string, string[]>,
  children_of: Record<string, string[]>,
  child_id: string,
  parent_id: string,
): void {
  if (!parents_of[child_id]) parents_of[child_id] = [];
  if (!children_of[parent_id]) children_of[parent_id] = [];
  if (!parents_of[child_id].includes(parent_id)) {
    parents_of[child_id].push(parent_id);
  }
  if (!children_of[parent_id].includes(child_id)) {
    children_of[parent_id].push(child_id);
  }
}

/**
 * Builds an ephemeral, lock-free one-way dependency graph in memory from specification files
 * and optional `@spec <id>` code mentions.
 */
export function build_trace_graph(workspace_root: string): trace_graph {
  const artifacts = parse_all_artifacts(workspace_root);
  const artifact_by_id: Record<string, parsed_artifact> = {};
  const parents_of: Record<string, string[]> = {};
  const children_of: Record<string, string[]> = {};
  const code_paths_by_id: Record<string, string[]> = {};
  const test_paths_by_id: Record<string, string[]> = {};

  for (const artifact of artifacts) {
    if (artifact.parse_error) continue;
    artifact_by_id[artifact.id] = artifact;
    parents_of[artifact.id] = [];
    children_of[artifact.id] = [];
    code_paths_by_id[artifact.id] = [...(artifact.frontmatter.code_paths ?? [])];
    test_paths_by_id[artifact.id] = [...(artifact.frontmatter.test_paths ?? [])];
  }

  for (const artifact of artifacts) {
    if (artifact.parse_error) continue;
    const fm = artifact.frontmatter;
    const parent_lists = [
      fm.realizes ?? [],
      fm.logical_components ?? [],
      fm.physical_components ?? [],
    ];
    for (const list of parent_lists) {
      for (const parent_id of list) {
        if (artifact_by_id[parent_id]) {
          add_edge(parents_of, children_of, artifact.id, parent_id);
        }
      }
    }
    for (const hosted_id of fm.hosts ?? []) {
      if (artifact_by_id[hosted_id]) {
        add_edge(parents_of, children_of, artifact.id, hosted_id);
      }
    }
    for (const dep_id of fm.depends_on ?? []) {
      if (artifact_by_id[dep_id]) {
        add_edge(parents_of, children_of, artifact.id, dep_id);
      }
    }
  }

  const optional_mentions_by_id = scan_optional_spec_mentions(workspace_root);

  return {
    artifact_by_id,
    parents_of,
    children_of,
    code_paths_by_id,
    test_paths_by_id,
    optional_mentions_by_id,
  };
}

function collect_transitive(
  start_id: string,
  adjacency: Record<string, string[]>,
): string[] {
  const visited = new Set<string>();
  const queue = [...(adjacency[start_id] ?? [])];
  const ordered: string[] = [];

  while (queue.length > 0) {
    const current_id = queue.shift()!;
    if (visited.has(current_id) || current_id === start_id) continue;
    visited.add(current_id);
    ordered.push(current_id);
    for (const next_id of adjacency[current_id] ?? []) {
      if (!visited.has(next_id)) {
        queue.push(next_id);
      }
    }
  }

  return ordered.sort();
}

/**
 * Computes transitive upstream ancestors, downstream dependents, mapped paths,
 * and optional `@spec` code mentions for a target artifact ID.
 */
export function compute_impact(workspace_root: string, target_id: string): impact_report {
  const graph = build_trace_graph(workspace_root);
  const target = graph.artifact_by_id[target_id];
  if (!target) {
    throw new Error(`Artifact "${target_id}" not found in specification workspace`);
  }

  const upstream = collect_transitive(target_id, graph.parents_of);
  const downstream = collect_transitive(target_id, graph.children_of);
  const scope_ids = [target_id, ...downstream];

  const code_path_set = new Set<string>();
  const test_path_set = new Set<string>();
  const mention_set = new Set<string>();

  for (const id of scope_ids) {
    for (const cp of graph.code_paths_by_id[id] ?? []) code_path_set.add(cp);
    for (const tp of graph.test_paths_by_id[id] ?? []) test_path_set.add(tp);
    for (const mp of graph.optional_mentions_by_id[id] ?? []) mention_set.add(mp);
  }

  return {
    target_id,
    target_type: target.type,
    upstream,
    downstream,
    code_paths: [...code_path_set].sort(),
    test_paths: [...test_path_set].sort(),
    optional_code_mentions: [...mention_set].sort(),
  };
}

function normalize_repo_path(raw_path: string): string {
  return raw_path
    .trim()
    .replace(/^"(.*)"$/, '$1')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/\/+$/, '');
}

function matches_declared_path(changed_file: string, declared_path: string): boolean {
  const norm_declared = normalize_repo_path(declared_path);
  if (!norm_declared) return false;
  return changed_file === norm_declared || changed_file.startsWith(`${norm_declared}/`);
}

/**
 * Lists modified, added, or untracked repository paths from git status and an optional base ref diff.
 */
export function list_git_changed_files(workspace_root: string, base_ref?: string): string[] {
  const files = new Set<string>();
  const run_git = (args: string[]): string =>
    execFileSync('git', args, {
      cwd: workspace_root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });

  let status_out: string;
  try {
    status_out = run_git(['status', '--porcelain']);
  } catch (err) {
    throw new Error(
      `Could not inspect git status in "${workspace_root}": ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  for (const raw_line of status_out.split(/\r?\n/)) {
    if (raw_line.length < 4) continue;
    let entry = raw_line.slice(3).trim();
    if (entry.includes(' -> ')) {
      entry = entry.split(' -> ').pop()!.trim();
    }
    const norm = normalize_repo_path(entry);
    if (norm) files.add(norm);
  }

  const ref = base_ref?.trim();
  if (ref) {
    let diff_out = '';
    try {
      diff_out = run_git(['diff', '--name-only', `${ref}...HEAD`]);
    } catch {
      try {
        diff_out = run_git(['diff', '--name-only', ref]);
      } catch (err) {
        throw new Error(
          `Could not diff against git ref "${ref}": ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    for (const raw_line of diff_out.split(/\r?\n/)) {
      const norm = normalize_repo_path(raw_line);
      if (norm) files.add(norm);
    }
  }

  return [...files].sort();
}

const upstream_contract_order: Partial<Record<artifact_type, number>> = {
  operational_capability: 0,
  system_capability: 1,
  logical_component: 2,
};

/**
 * Maps changed repository file paths back to owning physical components, affected functional chains,
 * recommended test paths, upstream contracts, and unmapped files.
 */
export function compute_files_impact(
  workspace_root: string,
  raw_files: string[],
): file_impact_report {
  const changed_files = [...new Set(raw_files.map(normalize_repo_path).filter(Boolean))].sort();
  const graph = build_trace_graph(workspace_root);
  const all_artifacts = Object.values(graph.artifact_by_id).sort((a, b) =>
    a.id.localeCompare(b.id),
  );

  const unmapped_files = new Set<string>();
  const owning_pcomps = new Set<string>();
  const touched_specs = new Set<string>();
  const affected_fchains = new Set<string>();
  const optional_code_mentions = new Set<string>();

  for (const file of changed_files) {
    let matched = false;

    for (const artifact of all_artifacts) {
      if (normalize_repo_path(artifact.relative_path) === file) {
        touched_specs.add(artifact.id);
        if (artifact.type === 'physical_component') owning_pcomps.add(artifact.id);
        if (artifact.type === 'functional_chain') affected_fchains.add(artifact.id);
        matched = true;
      }
    }

    for (const artifact of all_artifacts) {
      if (artifact.type === 'physical_component') {
        if ((graph.code_paths_by_id[artifact.id] ?? []).some((cp) => matches_declared_path(file, cp))) {
          owning_pcomps.add(artifact.id);
          matched = true;
        }
      }
      if (artifact.type === 'functional_chain') {
        if ((graph.test_paths_by_id[artifact.id] ?? []).some((tp) => matches_declared_path(file, tp))) {
          affected_fchains.add(artifact.id);
          matched = true;
        }
      }
    }

    for (const [spec_id, mention_paths] of Object.entries(graph.optional_mentions_by_id)) {
      if (!graph.artifact_by_id[spec_id]) continue;
      if (mention_paths.some((mp) => normalize_repo_path(mp) === file)) {
        touched_specs.add(spec_id);
        optional_code_mentions.add(file);
        matched = true;
      }
    }

    if (!matched) {
      unmapped_files.add(file);
    }
  }

  const upstream_contracts = new Set<string>();
  const seeds = [...new Set([...owning_pcomps, ...touched_specs, ...affected_fchains])];
  for (const seed_id of seeds) {
    const seed_art = graph.artifact_by_id[seed_id];
    if (seed_art && upstream_contract_order[seed_art.type] !== undefined) {
      upstream_contracts.add(seed_id);
    }
    for (const up_id of collect_transitive(seed_id, graph.parents_of)) {
      const up_art = graph.artifact_by_id[up_id];
      if (up_art && upstream_contract_order[up_art.type] !== undefined) {
        upstream_contracts.add(up_id);
      }
    }
    for (const down_id of collect_transitive(seed_id, graph.children_of)) {
      const down_art = graph.artifact_by_id[down_id];
      if (down_art?.type === 'functional_chain') {
        affected_fchains.add(down_id);
      }
    }
  }

  const recommended_test_paths = new Set<string>();
  for (const fc_id of affected_fchains) {
    for (const tp of graph.test_paths_by_id[fc_id] ?? []) {
      recommended_test_paths.add(tp);
    }
  }

  const sorted_upstream = [...upstream_contracts].sort((a, b) => {
    const order_a = upstream_contract_order[graph.artifact_by_id[a].type] ?? 99;
    const order_b = upstream_contract_order[graph.artifact_by_id[b].type] ?? 99;
    return order_a - order_b || a.localeCompare(b);
  });

  return {
    changed_files,
    unmapped_files: [...unmapped_files].sort(),
    owning_pcomps: [...owning_pcomps].sort(),
    touched_specs: [...touched_specs].sort(),
    affected_fchains: [...affected_fchains].sort(),
    upstream_contracts: sorted_upstream,
    recommended_test_paths: [...recommended_test_paths].sort(),
    optional_code_mentions: [...optional_code_mentions].sort(),
  };
}

/**
 * Returns true when an operational capability's activities are all covered by external realizations.
 */
export function is_oc_fully_external(artifact: parsed_artifact): boolean {
  if (artifact.type !== 'operational_capability') return false;
  const activities = artifact.frontmatter.operational_activities ?? [];
  if (activities.length === 0) return false;
  const realized_activities = new Set(
    (artifact.frontmatter.external_realizations ?? []).map((item) => item.activity),
  );
  return activities.every((activity) => realized_activities.has(activity));
}

/**
 * Evaluates advisory coverage gaps across the five Arcadia layers without mutating files.
 */
export function compute_coverage_gaps(workspace_root: string): coverage_gap[] {
  const graph = build_trace_graph(workspace_root);
  const gaps: coverage_gap[] = [];

  for (const artifact of Object.values(graph.artifact_by_id).sort((a, b) =>
    a.id.localeCompare(b.id),
  )) {
    const child_ids = graph.children_of[artifact.id] ?? [];
    const child_types = new Set(
      child_ids.map((cid) => graph.artifact_by_id[cid]?.type).filter(Boolean),
    );

    if (
      artifact.type === 'operational_capability' &&
      !child_types.has('system_capability') &&
      !is_oc_fully_external(artifact)
    ) {
      gaps.push({
        artifact_id: artifact.id,
        artifact_type: artifact.type,
        code: 'uncovered_operational_capability',
        message: `${artifact.id} has no realizing system_capability yet`,
      });
    }

    if (artifact.type === 'system_capability') {
      if (!child_types.has('logical_component')) {
        gaps.push({
          artifact_id: artifact.id,
          artifact_type: artifact.type,
          code: 'uncovered_system_capability_lcomp',
          message: `${artifact.id} has no realizing logical_component yet`,
        });
      }
      if (!child_types.has('functional_chain')) {
        gaps.push({
          artifact_id: artifact.id,
          artifact_type: artifact.type,
          code: 'uncovered_system_capability_fchain',
          message: `${artifact.id} has no realizing functional_chain yet`,
        });
      }
    }

    if (artifact.type === 'logical_component' && !child_types.has('physical_component')) {
      gaps.push({
        artifact_id: artifact.id,
        artifact_type: artifact.type,
        code: 'uncovered_logical_component',
        message: `${artifact.id} has no realizing physical_component yet`,
      });
    }

    if (artifact.type === 'functional_chain') {
      const stage = artifact.frontmatter.refinement_stage ?? 'logical_draft';
      const tests = artifact.frontmatter.test_paths ?? [];
      if (stage === 'logical_draft') {
        gaps.push({
          artifact_id: artifact.id,
          artifact_type: artifact.type,
          code: 'unrefined_functional_chain',
          message: `${artifact.id} is still logical_draft; refine to physical_refined with concrete components and test_paths`,
        });
      } else if (stage === 'physical_refined' || stage === 'verified') {
        if (tests.length === 0) {
          gaps.push({
            artifact_id: artifact.id,
            artifact_type: artifact.type,
            code: 'missing_chain_test_paths',
            message: `${artifact.id} is ${stage} but defines no test_paths`,
          });
        } else if (stage === 'verified') {
          for (const test_path of tests) {
            if (!path_exists(workspace_root, test_path)) {
              gaps.push({
                artifact_id: artifact.id,
                artifact_type: artifact.type,
                code: 'missing_test_file',
                message: `${artifact.id} references missing test file "${test_path}"`,
              });
            }
          }
        }
      }
    }
  }

  return gaps;
}

/**
 * Finds `agreed` downstream children whose upstream parents are currently `modified`.
 */
export function compute_stale_children(workspace_root: string): stale_child_entry[] {
  const graph = build_trace_graph(workspace_root);
  const modified_parents_by_child = new Map<string, Set<string>>();

  for (const parent of Object.values(graph.artifact_by_id)) {
    if (parent.effective_status !== 'modified') continue;
    const downstream_ids = collect_transitive(parent.id, graph.children_of);
    for (const child_id of downstream_ids) {
      const child = graph.artifact_by_id[child_id];
      if (!child || child.effective_status !== 'agreed') continue;
      let parents = modified_parents_by_child.get(child_id);
      if (!parents) {
        parents = new Set<string>();
        modified_parents_by_child.set(child_id, parents);
      }
      parents.add(parent.id);
    }
  }

  const stale_children: stale_child_entry[] = [];
  for (const [child_id, parents] of modified_parents_by_child.entries()) {
    const child = graph.artifact_by_id[child_id];
    stale_children.push({
      id: child.id,
      type: child.type,
      title: child.title,
      modified_parents: [...parents].sort(),
    });
  }

  return stale_children.sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * Computes topological build waves across behavioral `physical_component` artifacts ordered by `depends_on`.
 */
export function compute_dependency_waves(workspace_root: string): dependency_wave[] {
  const graph = build_trace_graph(workspace_root);
  const behavioral_pcomps = Object.values(graph.artifact_by_id)
    .filter((a) => a.type === 'physical_component' && a.frontmatter.pcomp_type !== 'node')
    .sort((a, b) => a.id.localeCompare(b.id));

  const behavioral_ids = new Set(behavioral_pcomps.map((p) => p.id));
  const in_degree = new Map<string, number>();
  const dependents_of = new Map<string, string[]>();

  for (const pcomp of behavioral_pcomps) {
    const deps = (pcomp.frontmatter.depends_on ?? []).filter((d) => behavioral_ids.has(d));
    const unique_deps = [...new Set(deps)];
    in_degree.set(pcomp.id, unique_deps.length);
    for (const dep_id of unique_deps) {
      const list = dependents_of.get(dep_id) ?? [];
      list.push(pcomp.id);
      dependents_of.set(dep_id, list);
    }
  }

  const waves: dependency_wave[] = [];
  const placed = new Set<string>();
  let ready = behavioral_pcomps
    .filter((p) => (in_degree.get(p.id) ?? 0) === 0)
    .map((p) => p.id)
    .sort();

  while (ready.length > 0) {
    waves.push({ wave: waves.length, pcomp_ids: ready });
    for (const id of ready) placed.add(id);
    const next_ready: string[] = [];
    for (const id of ready) {
      for (const dependent of dependents_of.get(id) ?? []) {
        const remaining = (in_degree.get(dependent) ?? 0) - 1;
        in_degree.set(dependent, remaining);
        if (remaining === 0 && !placed.has(dependent)) {
          next_ready.push(dependent);
        }
      }
    }
    ready = next_ready.sort();
  }

  const cyclic_leftovers = behavioral_pcomps
    .map((p) => p.id)
    .filter((id) => !placed.has(id))
    .sort();
  if (cyclic_leftovers.length > 0) {
    waves.push({ wave: waves.length, pcomp_ids: cyclic_leftovers });
  }

  return waves;
}
