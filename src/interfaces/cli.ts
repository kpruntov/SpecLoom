#!/usr/bin/env node
import { readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Command } from 'commander';
import { onboard_target_slice } from '../controllers/brownfield_controller.js';
import {
  assemble_context_pack,
  render_context_pack_markdown,
} from '../controllers/context_controller.js';
import { compute_coverage_gaps, compute_impact } from '../controllers/graph_controller.js';
import {
  compute_readiness_rollup,
  export_stakeholder_report,
} from '../controllers/report_controller.js';
import {
  handshake_artifacts,
  init_workspace,
  upgrade_workspace,
  validate_workspace,
} from '../controllers/validation_controller.js';
import { resolve_package_root } from '../storage/workspace_store.js';
import {
  format_export_result,
  format_handshake_result,
  format_impact_report,
  format_init_result,
  format_onboard_result,
  format_status_summary,
  format_upgrade_result,
  format_validation_report,
} from './formatters.js';

function read_package_version(): string {
  try {
    const pkg_path = join(resolve_package_root(), 'package.json');
    const pkg = JSON.parse(readFileSync(pkg_path, 'utf8')) as { version?: string };
    return pkg.version ?? '6.0.0';
  } catch {
    return '6.0.0';
  }
}

function get_workspace_root(program: Command): string {
  const opts = program.opts<{ dir?: string }>();
  return opts.dir ? resolve(opts.dir) : process.cwd();
}

function is_json_mode(program: Command): boolean {
  return program.opts<{ json?: boolean }>().json === true;
}

/**
 * Builds the SpecLoom 2.0 CLI `Command` instance.
 */
export function create_cli_program(): Command {
  const program = new Command();

  program
    .name('specloom')
    .description('SpecLoom 2.0 — MBSE/Arcadia specification, traceability, and context-pack engine')
    .version(read_package_version())
    .option('--dir <path>', 'Workspace root directory (defaults to current working directory)')
    .option('--json', 'Output deterministic JSON');

  program
    .command('init')
    .description('Scaffold .specloom/ phase directories, schemas, and portable skills')
    .action(() => {
      const result = init_workspace(get_workspace_root(program));
      console.log(is_json_mode(program) ? JSON.stringify(result, null, 2) : format_init_result(result));
    });

  program
    .command('upgrade')
    .description('Refresh bundled schemas and portable skills without touching .specloom/ specs')
    .action(() => {
      const result = upgrade_workspace(get_workspace_root(program));
      console.log(is_json_mode(program) ? JSON.stringify(result, null, 2) : format_upgrade_result(result));
    });

  program
    .command('check')
    .description('Validate schemas, one-way references, sequence diagrams, and coverage gaps')
    .option('--strict', 'Fail on advisory coverage gaps, un-handshaked drafts, or modified drift')
    .action((cmd_opts: { strict?: boolean }) => {
      const workspace_root = get_workspace_root(program);
      const coverage_gaps = compute_coverage_gaps(workspace_root);
      const report = validate_workspace(workspace_root, {
        strict: cmd_opts.strict === true,
        coverage_gaps,
      });
      console.log(
        is_json_mode(program) ? JSON.stringify(report, null, 2) : format_validation_report(report),
      );
      if (!report.ok) {
        process.exitCode = 1;
      }
    });

  program
    .command('status')
    .description('Show phase handshake counts, drift, and mission verification readiness')
    .action(() => {
      const workspace_root = get_workspace_root(program);
      const coverage_gaps = compute_coverage_gaps(workspace_root);
      const report = validate_workspace(workspace_root, { coverage_gaps });
      const rollup = compute_readiness_rollup(workspace_root);
      if (is_json_mode(program)) {
        console.log(JSON.stringify({ report, rollup }, null, 2));
      } else {
        console.log(format_status_summary(report, rollup));
      }
    });

  program
    .command('context')
    .description('Assemble a minimal, self-contained context_pack for a target ID')
    .argument('<id>', 'Target artifact ID (e.g., fchain_001 or pcomp_004)')
    .option('--format <format>', 'Output format: json or md', 'json')
    .action((id: string, cmd_opts: { format: string }) => {
      const workspace_root = get_workspace_root(program);
      const pack = assemble_context_pack(workspace_root, id);
      const use_json = is_json_mode(program) || cmd_opts.format === 'json';
      console.log(use_json ? JSON.stringify(pack, null, 2) : render_context_pack_markdown(pack));
    });

  program
    .command('impact')
    .description('Compute upstream and downstream blast radius for an artifact ID')
    .argument('<id>', 'Target artifact ID')
    .action((id: string) => {
      const impact = compute_impact(get_workspace_root(program), id);
      console.log(is_json_mode(program) ? JSON.stringify(impact, null, 2) : format_impact_report(impact));
    });

  program
    .command('handshake')
    .description('Record human sign-off SHA-256 hashes on draft or modified artifacts')
    .option('--id <id>', 'Artifact ID to handshake')
    .option('--phase <phase>', 'Phase name or directory to handshake')
    .option('--all', 'Handshake all draft or modified artifacts')
    .action((cmd_opts: { id?: string; phase?: string; all?: boolean }) => {
      const result = handshake_artifacts(get_workspace_root(program), cmd_opts);
      console.log(
        is_json_mode(program) ? JSON.stringify(result, null, 2) : format_handshake_result(result),
      );
    });

  program
    .command('export')
    .description('Compile consolidated Markdown specification and acceptance report')
    .option('--out <path>', 'Relative output file path', 'docs/specloom_report.md')
    .action((cmd_opts: { out: string }) => {
      const result = export_stakeholder_report(get_workspace_root(program), cmd_opts.out);
      console.log(
        is_json_mode(program) ? JSON.stringify(result, null, 2) : format_export_result(result),
      );
    });

  program
    .command('onboard')
    .description('Scaffold an incremental specification slice for existing code paths')
    .argument('<paths...>', 'Target source or test paths to inspect')
    .requiredOption('--name <slice_name>', 'Name for the incremental brownfield slice')
    .action((paths: string[], cmd_opts: { name: string }) => {
      const result = onboard_target_slice(get_workspace_root(program), paths, cmd_opts.name);
      console.log(
        is_json_mode(program) ? JSON.stringify(result, null, 2) : format_onboard_result(result),
      );
    });

  return program;
}

function is_main_module(): boolean {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
  }
}

if (is_main_module()) {
  create_cli_program().parseAsync(process.argv).catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
