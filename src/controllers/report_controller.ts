import { join } from 'node:path';
import {
  type capability_readiness,
  type chain_readiness,
  type export_result,
  type parsed_artifact,
  type readiness_rollup,
} from '../domain/types.js';
import { path_exists, write_spec_file } from '../storage/workspace_store.js';
import { build_trace_graph } from './graph_controller.js';
import { parse_all_artifacts } from './validation_controller.js';

/**
 * Computes functional chain verification readiness and rolls it up to system and operational capabilities.
 */
export function compute_readiness_rollup(workspace_root: string): readiness_rollup {
  const graph = build_trace_graph(workspace_root);
  const all_artifacts = Object.values(graph.artifact_by_id).sort((a, b) =>
    a.id.localeCompare(b.id),
  );

  const chain_map = new Map<string, chain_readiness>();
  const functional_chains: chain_readiness[] = [];

  for (const artifact of all_artifacts) {
    if (artifact.type !== 'functional_chain') continue;
    const stage = artifact.frontmatter.refinement_stage ?? 'logical_draft';
    const test_paths = [...(artifact.frontmatter.test_paths ?? [])];
    const missing_test_paths = test_paths.filter((tp) => !path_exists(workspace_root, tp));
    const ready =
      (stage === 'physical_refined' || stage === 'verified') &&
      test_paths.length > 0 &&
      missing_test_paths.length === 0;

    const record: chain_readiness = {
      id: artifact.id,
      title: artifact.title,
      refinement_stage: stage,
      status: artifact.effective_status,
      realizes: [...(artifact.frontmatter.realizes ?? [])],
      test_paths,
      missing_test_paths,
      ready,
    };
    chain_map.set(artifact.id, record);
    functional_chains.push(record);
  }

  const system_capabilities: capability_readiness[] = [];
  const sc_to_chains = new Map<string, chain_readiness[]>();

  for (const artifact of all_artifacts) {
    if (artifact.type !== 'system_capability') continue;
    const realizing_chains = functional_chains.filter((fc) => fc.realizes.includes(artifact.id));
    sc_to_chains.set(artifact.id, realizing_chains);
    system_capabilities.push({
      id: artifact.id,
      title: artifact.title,
      status: artifact.effective_status,
      chains: realizing_chains,
      ready_chain_count: realizing_chains.filter((c) => c.ready).length,
      total_chain_count: realizing_chains.length,
    });
  }

  const operational_capabilities: capability_readiness[] = [];
  for (const artifact of all_artifacts) {
    if (artifact.type !== 'operational_capability') continue;
    const child_scs = all_artifacts.filter(
      (sc) =>
        sc.type === 'system_capability' &&
        (sc.frontmatter.realizes ?? []).includes(artifact.id),
    );
    const chain_set = new Map<string, chain_readiness>();
    for (const sc of child_scs) {
      for (const fc of sc_to_chains.get(sc.id) ?? []) {
        chain_set.set(fc.id, fc);
      }
    }
    const oc_chains = [...chain_set.values()].sort((a, b) => a.id.localeCompare(b.id));
    operational_capabilities.push({
      id: artifact.id,
      title: artifact.title,
      status: artifact.effective_status,
      chains: oc_chains,
      ready_chain_count: oc_chains.filter((c) => c.ready).length,
      total_chain_count: oc_chains.length,
      mission_checks: artifact.checklists['## Mission Acceptance Checks'] ?? [],
    });
  }

  return {
    functional_chains,
    system_capabilities,
    operational_capabilities,
  };
}

function render_phase_section(title: string, items: parsed_artifact[]): string[] {
  const lines: string[] = [];
  lines.push(`## ${title} (${items.length})`);
  lines.push('');
  if (items.length === 0) {
    lines.push('_No artifacts defined._');
    lines.push('');
    return lines;
  }
  lines.push('| ID | Title | Status | Links |');
  lines.push('| :--- | :--- | :--- | :--- |');
  for (const item of items) {
    const links = [
      ...(item.frontmatter.realizes ?? []),
      ...(item.frontmatter.hosts ?? []),
      ...(item.frontmatter.physical_components ?? []),
    ];
    lines.push(
      `| \`${item.id}\` | ${item.title} | \`${item.effective_status}\` | ${links.length > 0 ? links.join(', ') : '—'} |`,
    );
  }
  lines.push('');
  for (const item of items) {
    lines.push(`### ${item.id}: ${item.title}`);
    lines.push(item.body.trim());
    lines.push('');
  }
  return lines;
}

/**
 * Compiles a consolidated, deterministic Markdown stakeholder and mission-acceptance report.
 */
export function export_stakeholder_report(
  workspace_root: string,
  out_path?: string,
): export_result {
  const artifacts = parse_all_artifacts(workspace_root).filter((a) => !a.parse_error);
  const rollup = compute_readiness_rollup(workspace_root);

  const by_type = (target_type: parsed_artifact['type']) =>
    artifacts
      .filter((a) => a.type === target_type)
      .sort((a, b) => a.id.localeCompare(b.id));

  const lines: string[] = [];
  lines.push('# SpecLoom Consolidated Specification & Acceptance Report');
  lines.push('');
  lines.push('## Mission Acceptance Summary');
  lines.push('');
  lines.push('| Operational Capability | Status | Ready Chains | Mission Checks |');
  lines.push('| :--- | :--- | :--- | :--- |');
  for (const oc of rollup.operational_capabilities) {
    const checks_count = oc.mission_checks?.length ?? 0;
    lines.push(
      `| \`${oc.id}\` — ${oc.title} | \`${oc.status}\` | ${oc.ready_chain_count}/${oc.total_chain_count} | ${checks_count} |`,
    );
  }
  lines.push('');

  lines.push(...render_phase_section('1. Operational Capabilities', by_type('operational_capability')));
  lines.push(...render_phase_section('2. System Capabilities', by_type('system_capability')));
  lines.push(...render_phase_section('3. Logical Architecture', by_type('logical_component')));
  lines.push(...render_phase_section('4. Physical Architecture', by_type('physical_component')));
  lines.push(...render_phase_section('5. Functional Chains', by_type('functional_chain')));

  const markdown = `${lines.join('\n').trim()}\n`;
  const resolved_out = out_path
    ? join(workspace_root, out_path)
    : join(workspace_root, 'docs', 'specloom_report.md');
  write_spec_file(resolved_out, markdown);

  return {
    out_path: resolved_out,
    markdown,
    rollup,
  };
}
