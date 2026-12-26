import {
  type delivery_progress_summary,
  type export_result,
  type fchain_delivery_state,
  type file_impact_report,
  type handshake_result,
  type impact_report,
  type init_result,
  type junit_chain_result,
  type junit_summary,
  type onboard_result,
  type open_decision_record,
  type pcomp_delivery_state,
  type readiness_rollup,
  type stale_child_entry,
  type upgrade_result,
  type validation_report,
} from '../domain/types.js';

export function format_init_result(result: init_result): string {
  const lines = [
    `Initialized SpecLoom workspace at ${result.workspace_root}`,
    `  Created directories: ${result.created_dirs.length}`,
    `  Copied assets: ${result.copied_files.length}`,
    `  Skipped existing: ${result.skipped_files.length}`,
  ];
  return lines.join('\n');
}

export function format_upgrade_result(result: upgrade_result): string {
  return [
    `Upgraded bundled schemas and skills at ${result.workspace_root}`,
    `  Updated files: ${result.updated_files.length}`,
  ].join('\n');
}

export function format_validation_report(report: validation_report): string {
  const lines: string[] = [];
  lines.push(`SpecLoom Check: ${report.ok ? 'PASS' : 'FAIL'} (${report.artifact_count} artifacts)`);
  lines.push(`  Errors: ${report.errors.length}`);
  lines.push(`  Draft (un-handshaked): ${report.draft_ids.length}`);
  lines.push(`  Drift (modified): ${report.drift_ids.length}`);
  lines.push(`  Coverage gaps (advisory): ${report.coverage_gaps.length}`);
  lines.push(`  Advisories: ${report.advisories.length}`);
  if (report.lint_warnings.length > 0) {
    lines.push(`  Lint warnings (advisory): ${report.lint_warnings.length}`);
  }
  if (report.junit_summary) {
    lines.push('');
    lines.push(...format_junit_summary_lines(report.junit_summary));
  }

  if (report.errors.length > 0) {
    lines.push('');
    lines.push('Errors:');
    for (const err of report.errors) {
      lines.push(`  - [${err.code}] ${err.file}: ${err.message}`);
    }
  }
  if (report.strict && report.draft_ids.length > 0) {
    lines.push('');
    lines.push(`Un-handshaked drafts (blocked by --strict): ${report.draft_ids.join(', ')}`);
  }
  if (report.drift_ids.length > 0) {
    lines.push('');
    lines.push(`Modified since handshake: ${report.drift_ids.join(', ')}`);
  }
  if (report.coverage_gaps.length > 0) {
    lines.push('');
    lines.push('Advisory Coverage Gaps:');
    for (const gap of report.coverage_gaps) {
      lines.push(`  - [${gap.code}] ${gap.message}`);
    }
  }
  if (report.advisories.length > 0) {
    lines.push('');
    lines.push('Architectural Advisories:');
    for (const adv of report.advisories) {
      lines.push(`  - [${adv.code}] ${adv.file}: ${adv.message}`);
    }
  }
  if (report.lint_warnings.length > 0) {
    lines.push('');
    lines.push('Advisory Lint Warnings:');
    for (const warn of report.lint_warnings) {
      lines.push(`  - [${warn.code}] ${warn.file}: ${warn.message}`);
    }
  }
  return lines.join('\n');
}

function format_grouped_open_decisions(open_decisions: open_decision_record[]): string[] {
  const lines: string[] = [];
  const unresolved = open_decisions.filter((d) => !d.resolution);
  const resolved = open_decisions.filter((d) => Boolean(d.resolution));

  if (unresolved.length === 0) {
    lines.push('Open Decisions: none');
  } else {
    lines.push(`Open Decisions (${unresolved.length}, grouped by owner):`);
    const by_owner = new Map<string, open_decision_record[]>();
    for (const dec of unresolved) {
      const group = by_owner.get(dec.owner) ?? [];
      group.push(dec);
      by_owner.set(dec.owner, group);
    }
    for (const [owner, items] of [...by_owner.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      lines.push(`  [${owner}]`);
      for (const item of items) {
        lines.push(`    - ${item.artifact_id} (${item.id}): ${item.text}`);
      }
    }
  }

  if (resolved.length > 0) {
    lines.push('');
    lines.push(`Resolved Decisions (${resolved.length}):`);
    for (const item of resolved) {
      const date_tag = item.resolved_at ? ` [${item.resolved_at}]` : '';
      lines.push(
        `  - ${item.artifact_id} (${item.id}, ${item.owner})${date_tag}: ${item.text} -> Resolution: ${item.resolution}`,
      );
    }
  }

  return lines;
}

function format_pcomp_counts(counts: Record<pcomp_delivery_state, number>): string {
  return `not_started=${counts.not_started}, in_progress=${counts.in_progress}, implemented=${counts.implemented}`;
}

function format_fchain_counts(counts: Record<fchain_delivery_state, number>): string {
  return `not_started=${counts.not_started}, in_progress=${counts.in_progress}, verified=${counts.verified}`;
}

function format_junit_summary_lines(js: junit_summary): string[] {
  return [
    `Test Results (JUnit: ${js.file}):`,
    `  - Chains: ${js.passed_chains} passed, ${js.failed_chains} failed, ${js.skipped_chains} skipped, ${js.not_run_chains} not_run`,
    `  - Cases: ${js.passed_cases}/${js.total_cases} passed (${js.failed_cases} failed, ${js.skipped_cases} skipped)`,
  ];
}

/**
 * Formats topological `depends_on` build waves, file presence, and optional `.specloom/progress.yaml` state.
 */
export function format_delivery_progress(summary: delivery_progress_summary): string {
  const lines: string[] = [];
  lines.push(
    `Delivery Progress (${summary.has_progress_file ? '.specloom/progress.yaml' : 'derived from files and depends_on'})`,
  );
  lines.push(`  Physical components (implementation): ${format_pcomp_counts(summary.pcomp_counts)}`);
  lines.push(`  Functional chains (verification): ${format_fchain_counts(summary.fchain_counts)}`);
  if (summary.junit_summary) {
    lines.push('');
    lines.push(...format_junit_summary_lines(summary.junit_summary));
  }
  if (summary.ready_parallel_pcomps.length > 0) {
    const pcomp_map = new Map(summary.physical_components.map((p) => [p.id, p]));
    lines.push('');
    lines.push(`Ready to Build in Parallel (${summary.ready_parallel_pcomps.length} unblocked):`);
    for (const pid of summary.ready_parallel_pcomps) {
      const item = pcomp_map.get(pid);
      if (!item) continue;
      lines.push(`  - ${item.id} (Wave ${item.wave}): ${item.title} -> specloom context ${item.id} --format md`);
    }
  }
  lines.push('');
  lines.push('Dependency Waves (by pcomp.depends_on):');

  const pcomp_by_id = new Map(summary.physical_components.map((p) => [p.id, p]));
  for (const wave of summary.waves) {
    lines.push(`  Wave ${wave.wave}:`);
    for (const pid of wave.pcomp_ids) {
      const item = pcomp_by_id.get(pid);
      if (!item) continue;
      const present = item.code_paths.length - item.missing_code_paths.length;
      const blocked =
        item.blocked_by.length > 0 ? ` | blocked_by=[${item.blocked_by.join(', ')}]` : '';
      const note = item.note ? ` | note: ${item.note}` : '';
      lines.push(
        `    - ${item.id} [${item.state}] code=${present}/${item.code_paths.length}${blocked}${note} | ${item.title}`,
      );
    }
  }

  if (summary.functional_chains.length > 0) {
    lines.push('');
    lines.push('Functional Chains:');
    for (const fc of summary.functional_chains) {
      const present = fc.test_paths.length - fc.missing_test_paths.length;
      const blocked =
        fc.blocked_by.length > 0 ? ` | blocked_by=[${fc.blocked_by.join(', ')}]` : '';
      const note = fc.note ? ` | note: ${fc.note}` : '';
      const junit_tag = fc.junit_result
        ? ` | junit=${fc.junit_result.status}(${fc.junit_result.passed}/${fc.junit_result.total})`
        : '';
      lines.push(
        `  - ${fc.id} [${fc.state}] (${fc.refinement_stage}) tests=${present}/${fc.test_paths.length}${junit_tag}${blocked}${note} | ${fc.title}`,
      );
    }
  }

  return lines.join('\n');
}

export function format_status_summary(
  report: validation_report,
  rollup: readiness_rollup,
  stale_children: stale_child_entry[] = [],
  open_decisions: open_decision_record[] = [],
  options: {
    decisions_only?: boolean;
    progress_only?: boolean;
    delivery_progress?: delivery_progress_summary;
  } = {},
): string {
  if (options.decisions_only) {
    return format_grouped_open_decisions(open_decisions).join('\n');
  }
  if (options.progress_only && options.delivery_progress) {
    return format_delivery_progress(options.delivery_progress);
  }

  const lines: string[] = [];
  lines.push(`SpecLoom Status (${report.artifact_count} artifacts)`);
  lines.push('');
  lines.push('Phases:');
  for (const [phase, counts] of Object.entries(report.phase_counts)) {
    lines.push(
      `  - ${phase}: agreed=${counts.agreed}, draft=${counts.draft}, modified=${counts.modified}`,
    );
  }
  lines.push('');
  lines.push('Verification Readiness:');
  for (const oc of rollup.operational_capabilities) {
    if (oc.external_only) {
      lines.push(
        `  - ${oc.id} (${oc.status}): external_only (realized externally) | ${oc.title}`,
      );
    } else {
      lines.push(
        `  - ${oc.id} (${oc.status}): ${oc.ready_chain_count}/${oc.total_chain_count} chains with test files | ${oc.title}`,
      );
    }
  }
  if (rollup.junit_summary) {
    lines.push('');
    lines.push(...format_junit_summary_lines(rollup.junit_summary));
    for (const fc of rollup.functional_chains) {
      const jr = fc.junit_result;
      if (!jr) continue;
      lines.push(`  - ${fc.id}: ${jr.status} (${jr.passed}/${jr.total} passed)`);
    }
  }
  const chains_with_missing_tests = rollup.functional_chains.filter(
    (fc) => fc.missing_test_paths.length > 0,
  );
  if (chains_with_missing_tests.length > 0) {
    lines.push('');
    lines.push('Missing Test Files:');
    for (const fc of chains_with_missing_tests) {
      lines.push(`  - ${fc.id} (${fc.refinement_stage}): ${fc.missing_test_paths.join(', ')}`);
    }
  }
  if (options.delivery_progress?.has_progress_file) {
    const dp = options.delivery_progress;
    lines.push('');
    lines.push('Delivery Progress (.specloom/progress.yaml):');
    lines.push(`  - Physical components (implementation): ${format_pcomp_counts(dp.pcomp_counts)}`);
    lines.push(`  - Functional chains (verification): ${format_fchain_counts(dp.fchain_counts)}`);
    const active = [
      ...dp.physical_components.filter((p) => p.state === 'in_progress'),
      ...dp.functional_chains.filter((f) => f.state === 'in_progress'),
    ];
    for (const item of active) {
      lines.push(
        item.note ? `  - ${item.id} [in_progress]: ${item.note}` : `  - ${item.id} [in_progress]`,
      );
    }
  }
  if (stale_children.length > 0) {
    lines.push('');
    lines.push('Stale Agreed Children (modified upstream parent):');
    for (const child of stale_children) {
      lines.push(
        `  - ${child.id} (${child.type}): modified parents [${child.modified_parents.join(', ')}] | ${child.title}`,
      );
    }
  }
  if (open_decisions.length > 0) {
    lines.push('');
    lines.push(...format_grouped_open_decisions(open_decisions));
  }
  if (report.errors.length > 0 || report.drift_ids.length > 0) {
    lines.push('');
    lines.push(
      `Health: ${report.errors.length} errors, ${report.drift_ids.length} modified, ${report.coverage_gaps.length} advisory gaps`,
    );
  }
  return lines.join('\n');
}

export function format_impact_report(impact: impact_report): string {
  return [
    `Impact Analysis: ${impact.target_id} (${impact.target_type})`,
    `  Upstream: ${impact.upstream.length > 0 ? impact.upstream.join(', ') : 'none'}`,
    `  Downstream: ${impact.downstream.length > 0 ? impact.downstream.join(', ') : 'none'}`,
    `  Code paths: ${impact.code_paths.length > 0 ? impact.code_paths.join(', ') : 'none'}`,
    `  Test paths: ${impact.test_paths.length > 0 ? impact.test_paths.join(', ') : 'none'}`,
    `  Optional @spec mentions: ${impact.optional_code_mentions.length > 0 ? impact.optional_code_mentions.join(', ') : 'none'}`,
  ].join('\n');
}

export function format_impact_markdown(impact: impact_report): string {
  const fmt_list = (items: string[]) =>
    items.length > 0 ? items.map((i) => `\`${i}\``).join(', ') : 'none';
  return [
    `### SpecLoom Impact: \`${impact.target_id}\` (${impact.target_type})`,
    '',
    '| Dimension | Artifacts / Paths |',
    '| :--- | :--- |',
    `| Upstream | ${fmt_list(impact.upstream)} |`,
    `| Downstream | ${fmt_list(impact.downstream)} |`,
    `| Code paths | ${fmt_list(impact.code_paths)} |`,
    `| Test paths | ${fmt_list(impact.test_paths)} |`,
    `| Optional @spec mentions | ${fmt_list(impact.optional_code_mentions)} |`,
  ].join('\n');
}

export function format_file_impact_report(report: file_impact_report): string {
  const fmt = (items: string[]) => (items.length > 0 ? items.join(', ') : 'none');
  return [
    `Changed-File Impact (${report.changed_files.length} file${report.changed_files.length === 1 ? '' : 's'})`,
    `  Changed files: ${fmt(report.changed_files)}`,
    `  Owning pcomps: ${fmt(report.owning_pcomps)}`,
    `  Touched specs: ${fmt(report.touched_specs)}`,
    `  Affected fchains: ${fmt(report.affected_fchains)}`,
    `  Upstream contracts: ${fmt(report.upstream_contracts)}`,
    `  Recommended test_paths: ${fmt(report.recommended_test_paths)}`,
    `  Optional @spec mentions: ${fmt(report.optional_code_mentions)}`,
    `  Unmapped files: ${fmt(report.unmapped_files)}`,
  ].join('\n');
}

/**
 * Formats reverse changed-file impact as a PR-ready Markdown table with a stable comment marker.
 */
export function format_file_impact_markdown(
  report: file_impact_report,
  options: {
    drift_ids?: string[];
    junit_results?: junit_chain_result[];
    junit_summary?: junit_summary;
  } = {},
): string {
  const fmt_list = (items: string[]) =>
    items.length > 0 ? items.map((i) => `\`${i}\``).join(', ') : 'none';
  const lines: string[] = [
    '<!-- specloom-pr-impact -->',
    '### SpecLoom PR Impact',
    '',
    '| Category | Items |',
    '| :--- | :--- |',
    `| Changed files (${report.changed_files.length}) | ${fmt_list(report.changed_files)} |`,
    `| Owning modules (\`pcomp\`) | ${fmt_list(report.owning_pcomps)} |`,
    `| Affected chains (\`fchain\`) | ${fmt_list(report.affected_fchains)} |`,
    `| Upstream contracts | ${fmt_list(report.upstream_contracts)} |`,
    `| Recommended tests | ${fmt_list(report.recommended_test_paths)} |`,
    `| Unmapped files | ${fmt_list(report.unmapped_files)} |`,
  ];

  if (options.drift_ids !== undefined) {
    lines.push('');
    lines.push(
      options.drift_ids.length === 0
        ? '**Baseline:** All specs agreed (0 modified since handshake).'
        : `**Modified since handshake (${options.drift_ids.length}):** ${fmt_list(options.drift_ids)}`,
    );
  }

  if (options.junit_summary) {
    const js = options.junit_summary;
    lines.push('');
    lines.push(
      `**Test Results (JUnit XML: \`${js.file}\`):** ${js.passed_chains} passed, ${js.failed_chains} failed, ${js.skipped_chains} skipped, ${js.not_run_chains} not_run (${js.passed_cases}/${js.total_cases} cases passed).`,
    );
  }

  if (options.junit_results && options.junit_results.length > 0) {
    const affected_set = new Set(report.affected_fchains);
    const chosen =
      affected_set.size > 0
        ? options.junit_results.filter((r) => affected_set.has(r.fchain_id))
        : options.junit_results;
    const rows = chosen.length > 0 ? chosen : options.junit_results;
    lines.push('');
    lines.push('| Functional Chain | Status | Cases |');
    lines.push('| :--- | :--- | :--- |');
    for (const row of rows) {
      lines.push(`| \`${row.fchain_id}\` | \`${row.status}\` | ${row.passed}/${row.total} |`);
    }
  }

  return lines.join('\n');
}

export function format_handshake_result(result: handshake_result): string {
  const header = result.dry_run
    ? `Handshake dry-run: would_update=${result.updated_ids.length}, already_agreed=${result.skipped_ids.length}`
    : `Handshake complete: updated=${result.updated_ids.length}, already_agreed=${result.skipped_ids.length}`;
  const lines = [header];
  const suffix = result.dry_run ? ' (dry-run)' : '';
  for (const item of result.artifacts) {
    lines.push(`  - ${item.id} (${item.file}) -> ${item.agreed_hash.slice(0, 12)}...${suffix}`);
  }
  return lines.join('\n');
}

export function format_export_result(result: export_result): string {
  if (result.format === 'md') {
    return `Exported stakeholder report to ${result.out_path} (${result.rollup.operational_capabilities.length} operational capabilities)`;
  }
  const lines = [`Exported SpecLoom overview (format=${result.format}):`];
  if (result.markdown !== undefined) {
    lines.push(`  Markdown: ${result.out_path}`);
  }
  if (result.html_path) {
    lines.push(`  HTML: ${result.html_path}${result.standalone ? ' (standalone)' : ''}`);
  }
  if (result.vendor_path) {
    lines.push(`  Vendor: ${result.vendor_path}`);
  }
  if (result.json_path) {
    lines.push(`  JSON: ${result.json_path}`);
  }
  if (result.stats) {
    lines.push(
      `  Graph: ${result.stats.artifacts} artifacts, ${result.stats.errors} errors, ${result.stats.warnings} warnings, ${result.stats.gaps} gaps`,
    );
  }
  return lines.join('\n');
}

export function format_onboard_result(result: onboard_result): string {
  const lines = [
    `Onboarded brownfield slice "${result.slice_name}"`,
    `  Created draft files: ${result.created_files.join(', ')}`,
    `  Discovered code paths: ${result.discovered_code_paths.length}`,
    `  Discovered test paths: ${result.discovered_test_paths.length}`,
  ];
  if (result.inferred_role) {
    lines.push(`  Inferred role: ${result.inferred_role}`);
  }
  if (result.detected_runtime_stack && result.detected_runtime_stack.length > 0) {
    lines.push(`  Detected runtime_stack: ${result.detected_runtime_stack.join(', ')}`);
  }
  return lines.join('\n');
}
