import {
  type export_result,
  type handshake_result,
  type impact_report,
  type init_result,
  type onboard_result,
  type readiness_rollup,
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
  return lines.join('\n');
}

export function format_status_summary(
  report: validation_report,
  rollup: readiness_rollup,
): string {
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
    lines.push(
      `  - ${oc.id} (${oc.status}): ${oc.ready_chain_count}/${oc.total_chain_count} chains ready | ${oc.title}`,
    );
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

export function format_handshake_result(result: handshake_result): string {
  const lines = [
    `Handshake complete: updated=${result.updated_ids.length}, already_agreed=${result.skipped_ids.length}`,
  ];
  for (const item of result.artifacts) {
    lines.push(`  - ${item.id} (${item.file}) -> ${item.agreed_hash.slice(0, 12)}...`);
  }
  return lines.join('\n');
}

export function format_export_result(result: export_result): string {
  return `Exported stakeholder report to ${result.out_path} (${result.rollup.operational_capabilities.length} operational capabilities)`;
}

export function format_onboard_result(result: onboard_result): string {
  return [
    `Onboarded brownfield slice "${result.slice_name}"`,
    `  Created draft files: ${result.created_files.join(', ')}`,
    `  Discovered code paths: ${result.discovered_code_paths.length}`,
    `  Discovered test paths: ${result.discovered_test_paths.length}`,
  ].join('\n');
}
