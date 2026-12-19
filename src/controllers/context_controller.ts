import {
  type context_pack,
  type parsed_artifact,
  type progress_entry,
  type referencing_chain_context,
} from '../domain/types.js';
import { build_trace_graph } from './graph_controller.js';
import { load_progress_file, load_project_overview } from './validation_controller.js';

/**
 * Extracts a minimal, self-contained, read-only `context_pack` centered on a target artifact ID.
 */
export function assemble_context_pack(
  workspace_root: string,
  target_id: string,
  options: { slice?: string } = {},
): context_pack {
  const graph = build_trace_graph(workspace_root);
  const target = graph.artifact_by_id[target_id];
  if (!target) {
    throw new Error(`Artifact "${target_id}" not found in specification workspace`);
  }
  if (options.slice && target.type !== 'physical_component') {
    throw new Error('--slice is only supported when targeting a physical_component');
  }

  const upstream_ids = new Set<string>();
  const component_ids = new Set<string>();

  // Walk upward realization lineage only (`realizes`) so `depends_on` does not leak unrelated slices
  const collect_realizes_upstream = (start_id: string) => {
    const queue = [...(graph.artifact_by_id[start_id]?.frontmatter.realizes ?? [])];
    while (queue.length > 0) {
      const parent_id = queue.shift()!;
      if (upstream_ids.has(parent_id) || parent_id === target_id) continue;
      const parent = graph.artifact_by_id[parent_id];
      if (!parent) continue;
      upstream_ids.add(parent_id);
      for (const next_parent of parent.frontmatter.realizes ?? []) {
        if (!upstream_ids.has(next_parent)) {
          queue.push(next_parent);
        }
      }
    }
  };

  collect_realizes_upstream(target_id);

  // Include participating components (and direct dependencies when targeting a single component)
  const related_candidates = [
    ...(target.frontmatter.logical_components ?? []),
    ...(target.frontmatter.physical_components ?? []),
    ...(target.type === 'physical_component' ? (target.frontmatter.depends_on ?? []) : []),
    ...(target.type === 'logical_component' ? (target.frontmatter.exchanges_with ?? []) : []),
  ];
  for (const rel_id of related_candidates) {
    if (rel_id !== target_id && graph.artifact_by_id[rel_id]) {
      component_ids.add(rel_id);
    }
  }
  for (const cid of component_ids) {
    upstream_ids.delete(cid);
  }

  const upstream: parsed_artifact[] = [...upstream_ids]
    .sort()
    .map((id) => graph.artifact_by_id[id]);
  const related_components: parsed_artifact[] = [...component_ids]
    .sort()
    .map((id) => graph.artifact_by_id[id]);

  const code_path_set = new Set<string>(target.frontmatter.code_paths ?? []);
  const test_path_set = new Set<string>(target.frontmatter.test_paths ?? []);
  const mention_set = new Set<string>(graph.optional_mentions_by_id[target_id] ?? []);

  for (const item of [...upstream, ...related_components]) {
    for (const cp of item.frontmatter.code_paths ?? []) code_path_set.add(cp);
    for (const tp of item.frontmatter.test_paths ?? []) test_path_set.add(tp);
    for (const mp of graph.optional_mentions_by_id[item.id] ?? []) mention_set.add(mp);
  }

  const referencing_chains: referencing_chain_context[] = [];
  if (target.type === 'physical_component') {
    let matched_chains = Object.values(graph.artifact_by_id)
      .filter(
        (artifact) =>
          artifact.type === 'functional_chain' &&
          (artifact.frontmatter.physical_components ?? []).includes(target_id),
      )
      .sort((a, b) => a.id.localeCompare(b.id));

    if (options.slice) {
      const sliced = matched_chains.find((chain) => chain.id === options.slice);
      if (!sliced) {
        throw new Error(
          `Slice "${options.slice}" is not a functional_chain referencing "${target_id}"`,
        );
      }
      matched_chains = [sliced];
    }

    for (const chain of matched_chains) {
      const chain_tests = [...(chain.frontmatter.test_paths ?? [])];
      for (const tp of chain_tests) {
        test_path_set.add(tp);
      }
      referencing_chains.push({
        id: chain.id,
        title: chain.title,
        refinement_stage: chain.frontmatter.refinement_stage ?? 'logical_draft',
        test_paths: chain_tests,
        verification_criteria: [...(chain.checklists['## Verification Criteria'] ?? [])],
      });
    }
  }

  const progress_file = load_progress_file(workspace_root);
  const overview = load_project_overview(workspace_root);
  const progress: Record<string, progress_entry> = {};
  const progress_ids = [
    target.id,
    ...related_components.map((c) => c.id),
    ...referencing_chains.map((c) => c.id),
  ];
  for (const pid of progress_ids) {
    if (progress_file.entries[pid]) {
      progress[pid] = progress_file.entries[pid];
    }
  }

  const pack: context_pack = {
    target,
    ...(overview ? { overview } : {}),
    upstream,
    related_components,
    referencing_chains,
    progress,
    code_paths: [...code_path_set].sort(),
    test_paths: [...test_path_set].sort(),
    optional_code_mentions: [...mention_set].sort(),
    estimated_tokens: 0,
  };
  pack.estimated_tokens = Math.ceil(render_context_pack_markdown(pack).length / 4);
  return pack;
}

/**
 * Renders a deterministic, compact Markdown representation of a `context_pack`.
 */
export function render_context_pack_markdown(pack: context_pack): string {
  const lines: string[] = [];
  lines.push(`# Context Pack: ${pack.target.id} — ${pack.target.title}`);
  if (pack.overview) {
    lines.push(
      pack.overview.tagline
        ? `- Project: **${pack.overview.name}** — ${pack.overview.tagline}`
        : `- Project: **${pack.overview.name}**`,
    );
  }
  lines.push(`- Type: \`${pack.target.type}\` | Status: \`${pack.target.effective_status}\``);
  lines.push(`- File: \`${pack.target.relative_path}\``);
  if (pack.estimated_tokens > 0) {
    lines.push(`- Estimated size: ~${pack.estimated_tokens} tokens`);
  }
  lines.push('');
  lines.push('## Target Specification');
  lines.push(pack.target.body.trim());
  lines.push('');

  if (pack.related_components.length > 0) {
    lines.push('## Related Components & Contracts');
    for (const comp of pack.related_components) {
      lines.push(`### ${comp.id} — ${comp.title} (\`${comp.type}\`)`);
      if (comp.frontmatter.interfaces && comp.frontmatter.interfaces.length > 0) {
        lines.push(`- Interfaces: ${comp.frontmatter.interfaces.join(', ')}`);
      }
      if (comp.frontmatter.code_paths && comp.frontmatter.code_paths.length > 0) {
        lines.push(`- Code Paths: ${comp.frontmatter.code_paths.join(', ')}`);
      }
      lines.push(comp.body.trim());
      lines.push('');
    }
  }

  if (pack.upstream.length > 0) {
    lines.push('## Upstream Intent & Capabilities');
    for (const up of pack.upstream) {
      lines.push(`- **${up.id}** (${up.type}): ${up.title}`);
      const criteria =
        up.checklists['## System Acceptance Criteria'] ??
        up.checklists['## Mission Acceptance Checks'] ??
        [];
      for (const item of criteria) {
        lines.push(`  - [${item.checked ? 'x' : ' '}] ${item.text}`);
      }
    }
    lines.push('');
  }

  if (pack.referencing_chains.length > 0) {
    lines.push('## Referencing Functional Chains & Verification Criteria');
    for (const chain of pack.referencing_chains) {
      lines.push(`### ${chain.id} — ${chain.title} (\`${chain.refinement_stage}\`)`);
      lines.push(
        `- Test Paths: ${chain.test_paths.length > 0 ? chain.test_paths.join(', ') : 'none'}`,
      );
      for (const item of chain.verification_criteria) {
        lines.push(`- [${item.checked ? 'x' : ' '}] ${item.text}`);
      }
      lines.push('');
    }
  }

  const progress_entries = Object.entries(pack.progress);
  if (progress_entries.length > 0) {
    lines.push('## Delivery Progress');
    for (const [id, entry] of progress_entries.sort((a, b) => a[0].localeCompare(b[0]))) {
      lines.push(
        entry.note
          ? `- \`${id}\`: \`${entry.state}\` — ${entry.note}`
          : `- \`${id}\`: \`${entry.state}\``,
      );
    }
    lines.push('');
  }

  lines.push('## Mapped Code & Test Paths');
  lines.push(`- \`code_paths\`: ${pack.code_paths.length > 0 ? pack.code_paths.join(', ') : 'none'}`);
  lines.push(`- \`test_paths\`: ${pack.test_paths.length > 0 ? pack.test_paths.join(', ') : 'none'}`);
  if (pack.optional_code_mentions.length > 0) {
    lines.push(`- \`optional_code_mentions\`: ${pack.optional_code_mentions.join(', ')}`);
  }

  return `${lines.join('\n').trim()}\n`;
}
