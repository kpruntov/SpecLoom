import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  type capability_readiness,
  type chain_readiness,
  type export_format,
  type export_options,
  type export_result,
  type open_decision_record,
  type parsed_artifact,
  type readiness_rollup,
} from '../domain/types.js';
import {
  path_exists,
  resolve_package_root,
  write_spec_file,
} from '../storage/workspace_store.js';
import {
  build_trace_graph,
  is_oc_fully_external,
} from './graph_controller.js';
import { load_project_overview, parse_all_artifacts } from './validation_controller.js';
import { build_visualization_graph, evaluate_junit_results } from './viz_graph_builder.js';

export {
  compute_delivery_progress,
  evaluate_junit_results,
  parse_junit_xml,
} from './viz_graph_builder.js';

/**
 * Computes functional chain verification readiness and rolls it up to system and operational capabilities.
 */
export function compute_readiness_rollup(
  workspace_root: string,
  options?: { junit_path?: string },
): readiness_rollup {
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
      external_only: is_oc_fully_external(artifact),
      external_realizations: [...(artifact.frontmatter.external_realizations ?? [])],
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

  return {
    functional_chains,
    system_capabilities,
    operational_capabilities,
    ...(junit ? { junit_summary: junit.summary } : {}),
  };
}

/**
 * Collects structured `open_decisions` entries across all valid artifacts, sorted by owner.
 */
export function collect_open_decisions(workspace_root: string): open_decision_record[] {
  const artifacts = parse_all_artifacts(workspace_root).filter((a) => !a.parse_error);
  const records: open_decision_record[] = [];

  for (const artifact of artifacts) {
    for (const decision of artifact.frontmatter.open_decisions ?? []) {
      records.push({
        artifact_id: artifact.id,
        artifact_type: artifact.type,
        artifact_title: artifact.title,
        id: decision.id,
        owner: decision.owner,
        text: decision.text,
        ...(decision.resolution ? { resolution: decision.resolution } : {}),
        ...(decision.resolved_at ? { resolved_at: decision.resolved_at } : {}),
      });
    }
  }

  return records.sort(
    (a, b) =>
      a.owner.localeCompare(b.owner) ||
      a.artifact_id.localeCompare(b.artifact_id) ||
      a.id.localeCompare(b.id),
  );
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

const valid_export_formats = new Set<export_format>(['md', 'html', 'json', 'all']);

function resolve_export_paths(
  workspace_root: string,
  format: export_format,
  out?: string,
  json_out?: string,
): { md_path: string; html_path: string; json_path: string } {
  const default_md = join(workspace_root, 'docs', 'specloom_report.md');
  const default_html = join(workspace_root, 'docs', 'specloom_overview.html');
  const default_json = join(workspace_root, 'docs', 'specloom_graph.json');

  if (format === 'md') {
    return {
      md_path: out ? join(workspace_root, out) : default_md,
      html_path: default_html,
      json_path: default_json,
    };
  }
  if (format === 'html') {
    return {
      md_path: default_md,
      html_path: out ? join(workspace_root, out) : default_html,
      json_path: json_out ? join(workspace_root, json_out) : default_json,
    };
  }
  if (format === 'json') {
    const resolved_json = json_out
      ? join(workspace_root, json_out)
      : out
        ? join(workspace_root, out)
        : default_json;
    return {
      md_path: default_md,
      html_path: default_html,
      json_path: resolved_json,
    };
  }

  // format === 'all'
  const is_file_out = Boolean(out && /\.(md|html|json)$/i.test(out));
  if (out && !is_file_out) {
    const out_dir = join(workspace_root, out);
    return {
      md_path: join(out_dir, 'specloom_report.md'),
      html_path: join(out_dir, 'specloom_overview.html'),
      json_path: json_out ? join(workspace_root, json_out) : join(out_dir, 'specloom_graph.json'),
    };
  }

  return {
    md_path: out && /\.md$/i.test(out) ? join(workspace_root, out) : default_md,
    html_path: out && /\.html$/i.test(out) ? join(workspace_root, out) : default_html,
    json_path: json_out
      ? join(workspace_root, json_out)
      : out && /\.json$/i.test(out)
        ? join(workspace_root, out)
        : default_json,
  };
}

function build_stakeholder_markdown(
  workspace_root: string,
  rollup: readiness_rollup,
): string {
  const artifacts = parse_all_artifacts(workspace_root).filter((a) => !a.parse_error);

  const by_type = (target_type: parsed_artifact['type']) =>
    artifacts
      .filter((a) => a.type === target_type)
      .sort((a, b) => a.id.localeCompare(b.id));

  const overview = load_project_overview(workspace_root);
  const lines: string[] = [];
  lines.push(
    overview
      ? `# ${overview.name} — Specification & Acceptance Report`
      : '# SpecLoom Consolidated Specification & Acceptance Report',
  );
  lines.push('');
  if (overview?.tagline) {
    lines.push(`_${overview.tagline}_`);
    lines.push('');
  }
  if (overview?.body) {
    lines.push(overview.body.trim());
    lines.push('');
  }
  lines.push('## Mission Acceptance Summary');
  lines.push('');
  lines.push('| Operational Capability | Status | Chains With Test Files | Mission Checks |');
  lines.push('| :--- | :--- | :--- | :--- |');
  for (const oc of rollup.operational_capabilities) {
    const checks_count = oc.mission_checks?.length ?? 0;
    lines.push(
      `| \`${oc.id}\` — ${oc.title} | \`${oc.status}\` | ${oc.ready_chain_count}/${oc.total_chain_count} | ${checks_count} |`,
    );
  }
  lines.push('');

  if (rollup.junit_summary) {
    const js = rollup.junit_summary;
    lines.push('### JUnit Test Results');
    lines.push('');
    lines.push(
      `Source: \`${js.file}\` — chains: ${js.passed_chains} passed, ${js.failed_chains} failed, ${js.skipped_chains} skipped, ${js.not_run_chains} not_run (cases: ${js.passed_cases}/${js.total_cases} passed).`,
    );
    lines.push('');
    lines.push('| Functional Chain | Result | Cases |');
    lines.push('| :--- | :--- | :--- |');
    for (const fc of rollup.functional_chains) {
      const jr = fc.junit_result;
      const status_label = jr ? `\`${jr.status}\`` : '`not_run`';
      const cases_label = jr ? `${jr.passed}/${jr.total}` : '0/0';
      lines.push(`| \`${fc.id}\` — ${fc.title} | ${status_label} | ${cases_label} |`);
    }
    lines.push('');
  }

  lines.push(...render_phase_section('1. Operational Capabilities', by_type('operational_capability')));
  lines.push(...render_phase_section('2. System Capabilities', by_type('system_capability')));
  lines.push(...render_phase_section('3. Logical Architecture', by_type('logical_component')));
  lines.push(...render_phase_section('4. Physical Architecture', by_type('physical_component')));
  lines.push(...render_phase_section('5. Functional Chains', by_type('functional_chain')));

  return `${lines.join('\n').trim()}\n`;
}

/**
 * Compiles stakeholder Markdown, interactive offline HTML overview, and/or resolved graph JSON.
 */
export function export_stakeholder_report(
  workspace_root: string,
  options?: string | export_options,
): export_result {
  const normalized: export_options =
    typeof options === 'string' ? { format: 'md', out: options } : (options ?? {});
  const format: export_format = normalized.format ?? 'md';
  if (!valid_export_formats.has(format)) {
    throw new Error(`Invalid export format "${format}". Expected md, html, json, or all`);
  }

  const rollup = compute_readiness_rollup(workspace_root, { junit_path: normalized.junit_path });
  const paths = resolve_export_paths(workspace_root, format, normalized.out, normalized.json_out);

  let markdown: string | undefined;
  if (format === 'md' || format === 'all') {
    markdown = build_stakeholder_markdown(workspace_root, rollup);
    write_spec_file(paths.md_path, markdown);
  }

  if (format === 'md') {
    return {
      format,
      out_path: paths.md_path,
      markdown,
      rollup,
    };
  }

  const graph = build_visualization_graph(workspace_root, { junit_path: normalized.junit_path });
  let html_path: string | undefined;
  let json_path: string | undefined;
  let vendor_path: string | undefined;
  let standalone: boolean | undefined;
  const split_vendor = normalized.split_vendor === true;

  if (format === 'html' || format === 'all') {
    const specviz_dir = join(resolve_package_root(), 'assets', 'specviz');
    const template_path = join(specviz_dir, 'template.html');
    if (!existsSync(template_path)) {
      throw new Error(`Bundled visualization template missing at ${template_path}`);
    }
    const vendor_src = join(specviz_dir, 'vendor');
    const escape_inline_script = (code: string) => code.replace(/<\/(script)/gi, '<\\/$1');
    let inline_vendor_block = '';

    if (split_vendor) {
      standalone = false;
      const vendor_dst = join(dirname(paths.html_path), 'vendor');
      if (existsSync(vendor_src)) {
        mkdirSync(dirname(vendor_dst), { recursive: true });
        cpSync(vendor_src, vendor_dst, { recursive: true });
        vendor_path = vendor_dst;
      }
    } else {
      const marked_path = join(vendor_src, 'marked.umd.js');
      const mermaid_path = join(vendor_src, 'mermaid.min.js');
      if (!existsSync(marked_path) || !existsSync(mermaid_path)) {
        throw new Error(`Bundled visualization vendor assets missing in ${vendor_src}`);
      }
      const marked_js = escape_inline_script(readFileSync(marked_path, 'utf8'));
      const mermaid_js = escape_inline_script(readFileSync(mermaid_path, 'utf8'));
      const marked_license = existsSync(join(vendor_src, 'LICENSE-marked'))
        ? readFileSync(join(vendor_src, 'LICENSE-marked'), 'utf8').trim()
        : 'marked (MIT License)';
      const mermaid_license = existsSync(join(vendor_src, 'LICENSE-mermaid'))
        ? readFileSync(join(vendor_src, 'LICENSE-mermaid'), 'utf8').trim()
        : 'mermaid (MIT License)';
      const license_comment = `<!--\nBundled third-party libraries (lazily loaded from inline text/plain blocks):\n\n--- marked ---\n${marked_license.replace(/-->/g, '-- >')}\n\n--- mermaid ---\n${mermaid_license.replace(/-->/g, '-- >')}\n-->`;
      inline_vendor_block = [
        license_comment,
        `<script type="text/plain" id="vendor-marked">${marked_js}</script>`,
        `<script type="text/plain" id="vendor-mermaid">${mermaid_js}</script>`,
      ].join('\n');
      standalone = true;
    }

    const template = readFileSync(template_path, 'utf8');
    // Escape "<" so embedded specification text can never close the script element
    const payload = JSON.stringify(graph).replace(/</g, '\\u003c');
    const html = template
      .replace('<!-- __INLINE_VENDOR__ -->', () => inline_vendor_block)
      .replace('__GRAPH_JSON__', () => payload);
    write_spec_file(paths.html_path, html);
    html_path = paths.html_path;
  }

  if (format === 'json' || format === 'all') {
    const exported_json = `${JSON.stringify(
      graph,
      (key, value) => (key === 'body' ? undefined : value),
      2,
    )}\n`;
    write_spec_file(paths.json_path, exported_json);
    json_path = paths.json_path;
  }

  const primary_out = format === 'html' ? html_path! : format === 'json' ? json_path! : paths.md_path;

  return {
    format,
    out_path: primary_out,
    html_path,
    json_path,
    vendor_path,
    standalone,
    markdown,
    rollup,
    stats: graph.stats,
  };
}
