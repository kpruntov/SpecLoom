#!/usr/bin/env node
import { readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { Command } from 'commander';
import { onboard_target_slice } from '../controllers/brownfield_controller.js';
import {
  assemble_context_pack,
  render_context_pack_markdown,
} from '../controllers/context_controller.js';
import {
  compute_coverage_gaps,
  compute_files_impact,
  compute_impact,
  compute_stale_children,
  list_git_changed_files,
} from '../controllers/graph_controller.js';
import {
  collect_open_decisions,
  compute_delivery_progress,
  compute_readiness_rollup,
  export_stakeholder_report,
} from '../controllers/report_controller.js';
import {
  handshake_artifacts,
  init_workspace,
  parse_all_artifacts,
  upgrade_workspace,
  valid_phase_help_text,
  validate_workspace,
} from '../controllers/validation_controller.js';
import { evaluate_junit_results } from '../controllers/viz_graph_builder.js';
import {
  type export_format,
  type harness_target,
  type junit_chain_result,
  type junit_summary,
} from '../domain/types.js';
import { resolve_package_root } from '../storage/workspace_store.js';
import {
  format_export_result,
  format_file_impact_markdown,
  format_file_impact_report,
  format_handshake_result,
  format_impact_markdown,
  format_impact_report,
  format_init_result,
  format_onboard_result,
  format_status_summary,
  format_upgrade_result,
  format_validation_report,
} from './formatters.js';

function parse_harness_option(raw?: string | string[]): harness_target[] | undefined {
  if (!raw) return undefined;
  const list = Array.isArray(raw) ? raw : [raw];
  const parsed = list
    .flatMap((entry) => entry.split(','))
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean) as harness_target[];
  return parsed.length > 0 ? parsed : undefined;
}

function evaluate_workspace_junit(
  workspace_root: string,
  junit_path?: string,
): { junit_results?: junit_chain_result[]; junit_summary?: junit_summary } {
  if (!junit_path) return {};
  const chains = parse_all_artifacts(workspace_root)
    .filter((a) => !a.parse_error && a.type === 'functional_chain')
    .map((a) => ({ id: a.id, test_paths: a.frontmatter.test_paths ?? [] }));
  const evaluated = evaluate_junit_results(workspace_root, junit_path, chains);
  return {
    junit_results: [...evaluated.by_chain.values()],
    junit_summary: evaluated.summary,
  };
}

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
 * Prompts the operator before handshaking multiple artifacts in an interactive terminal.
 */
export async function confirm_multi_handshake(
  ids: string[],
  ask?: (question: string) => Promise<string>,
): Promise<boolean> {
  const prompt_text = `Handshake ${ids.length} artifacts (${ids.join(', ')})? [y/N] `;
  let answer: string;
  if (ask) {
    answer = await ask(prompt_text);
  } else {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      answer = await rl.question(prompt_text);
    } finally {
      rl.close();
    }
  }
  const normalized = answer.trim().toLowerCase();
  return normalized === 'y' || normalized === 'yes';
}

/**
 * Builds the SpecLoom CLI `Command` instance.
 */
export function create_cli_program(): Command {
  const program = new Command();

  program
    .name('specloom')
    .description('SpecLoom — MBSE/Arcadia specification, traceability, and context-pack engine')
    .version(read_package_version())
    .option('--dir <path>', 'Workspace root directory (defaults to current working directory)')
    .option('--json', 'Output deterministic JSON');

  program
    .command('init')
    .description('Scaffold .specloom/ phase directories, schemas, and portable skills')
    .option(
      '--harness <targets>',
      'Optional IDE harness adapters: claude, cursor, copilot, or all (comma-separated)',
    )
    .action((cmd_opts: { harness?: string }) => {
      const result = init_workspace(get_workspace_root(program), {
        harness: parse_harness_option(cmd_opts.harness),
      });
      console.log(is_json_mode(program) ? JSON.stringify(result, null, 2) : format_init_result(result));
    });

  program
    .command('upgrade')
    .description('Refresh bundled schemas and portable skills without touching .specloom/ specs')
    .option(
      '--harness <targets>',
      'Optional IDE harness adapters: claude, cursor, copilot, or all (comma-separated)',
    )
    .action((cmd_opts: { harness?: string }) => {
      const result = upgrade_workspace(get_workspace_root(program), {
        harness: parse_harness_option(cmd_opts.harness),
      });
      console.log(is_json_mode(program) ? JSON.stringify(result, null, 2) : format_upgrade_result(result));
    });

  program
    .command('check')
    .description('Validate schemas, one-way references, sequence diagrams, and coverage gaps')
    .option('--strict', 'Fail on advisory coverage gaps, un-handshaked drafts, or modified drift')
    .option(
      '--lint',
      'Run non-blocking STE language (<=25 words), criteria count (3-5), and .specloom/terms.yaml glossary checks',
    )
    .option(
      '--junit <path>',
      'Standard JUnit XML test report (Vitest, pytest, Go, Rust, etc.); fails --strict on failed or 0-case chains',
    )
    .action((cmd_opts: { strict?: boolean; lint?: boolean; junit?: string }) => {
      const workspace_root = get_workspace_root(program);
      const coverage_gaps = compute_coverage_gaps(workspace_root);
      const junit = evaluate_workspace_junit(workspace_root, cmd_opts.junit);
      const report = validate_workspace(workspace_root, {
        strict: cmd_opts.strict === true,
        coverage_gaps,
        lint: cmd_opts.lint === true,
        junit_results: junit.junit_results,
        junit_summary: junit.junit_summary,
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
    .description(
      'Show phase handshake counts, drift, stale children, open decisions, delivery waves, and readiness',
    )
    .option('--decisions', 'Display structured open_decisions grouped by owner team')
    .option(
      '--progress',
      'Show topological depends_on build waves, file presence, and .specloom/progress.yaml delivery state',
    )
    .option(
      '--junit <path>',
      'Standard JUnit XML test report (Vitest, pytest, Go, Rust, etc.) for pass/fail chain results',
    )
    .action((cmd_opts: { decisions?: boolean; progress?: boolean; junit?: string }) => {
      const workspace_root = get_workspace_root(program);
      const coverage_gaps = compute_coverage_gaps(workspace_root);
      const report = validate_workspace(workspace_root, { coverage_gaps });
      const rollup = compute_readiness_rollup(workspace_root, { junit_path: cmd_opts.junit });
      const stale_children = compute_stale_children(workspace_root);
      const open_decisions = collect_open_decisions(workspace_root);
      const delivery_progress = compute_delivery_progress(workspace_root, {
        junit_path: cmd_opts.junit,
      });
      if (is_json_mode(program)) {
        console.log(
          JSON.stringify(
            { report, rollup, stale_children, open_decisions, delivery_progress },
            null,
            2,
          ),
        );
      } else {
        console.log(
          format_status_summary(report, rollup, stale_children, open_decisions, {
            decisions_only: cmd_opts.decisions === true,
            progress_only: cmd_opts.progress === true,
            delivery_progress,
          }),
        );
      }
    });

  program
    .command('context')
    .description('Assemble a minimal, self-contained context_pack for a target ID')
    .argument('<id>', 'Target artifact ID (e.g., fchain_001 or pcomp_004)')
    .option('--format <format>', 'Output format: json or md', 'json')
    .option(
      '--slice <fchain_id>',
      'Scope physical_component tests and verification criteria to one functional chain',
    )
    .action((id: string, cmd_opts: { format: string; slice?: string }) => {
      const workspace_root = get_workspace_root(program);
      const pack = assemble_context_pack(workspace_root, id, { slice: cmd_opts.slice });
      const use_json = is_json_mode(program) || cmd_opts.format === 'json';
      console.log(use_json ? JSON.stringify(pack, null, 2) : render_context_pack_markdown(pack));
    });

  program
    .command('impact')
    .description('Compute blast radius for an artifact ID or reverse impact from changed files')
    .argument('[id]', 'Target artifact ID (omit when using --files or --changed)')
    .option('--files <paths...>', 'Compute reverse impact from changed repository file paths')
    .option(
      '--changed [base]',
      'Compute reverse impact from git changed files (optionally diffed against <base>)',
    )
    .option('--format <format>', 'Output format: text or md', 'text')
    .option(
      '--junit <path>',
      'Standard JUnit XML test report (Vitest, pytest, Go, Rust, etc.) for Markdown impact output',
    )
    .action(
      (
        id: string | undefined,
        cmd_opts: { files?: string[]; changed?: boolean | string; format?: string; junit?: string },
      ) => {
        const workspace_root = get_workspace_root(program);
        const use_changed = cmd_opts.changed !== undefined && cmd_opts.changed !== false;
        const has_files = Array.isArray(cmd_opts.files) && cmd_opts.files.length > 0;
        const use_md = cmd_opts.format === 'md' && !is_json_mode(program);
        if (use_changed || has_files) {
          const base_ref = typeof cmd_opts.changed === 'string' ? cmd_opts.changed : undefined;
          const files = [
            ...(use_changed ? list_git_changed_files(workspace_root, base_ref) : []),
            ...(has_files ? cmd_opts.files! : []),
          ];
          const file_impact = compute_files_impact(workspace_root, files);
          if (use_md) {
            const junit = evaluate_workspace_junit(workspace_root, cmd_opts.junit);
            const drift_ids = validate_workspace(workspace_root).drift_ids;
            console.log(
              format_file_impact_markdown(file_impact, {
                drift_ids,
                junit_results: junit.junit_results,
                junit_summary: junit.junit_summary,
              }),
            );
            return;
          }
          console.log(
            is_json_mode(program)
              ? JSON.stringify(file_impact, null, 2)
              : format_file_impact_report(file_impact),
          );
          return;
        }
        if (!id) {
          throw new Error('Provide an artifact ID, --files <paths...>, or --changed [base]');
        }
        const impact = compute_impact(workspace_root, id);
        if (use_md) {
          console.log(format_impact_markdown(impact));
          return;
        }
        console.log(is_json_mode(program) ? JSON.stringify(impact, null, 2) : format_impact_report(impact));
      },
    );

  program
    .command('handshake')
    .description('Record human sign-off SHA-256 hashes on draft or modified artifacts')
    .option('--id <id>', 'Artifact ID to handshake')
    .option('--phase <phase>', `Exact phase filter (${valid_phase_help_text})`)
    .option('--all', 'Handshake all draft or modified artifacts')
    .option('--dry-run', 'Preview matching artifacts without writing files')
    .option('-y, --yes', 'Skip interactive confirmation when handshaking multiple artifacts')
    .action(
      async (cmd_opts: {
        id?: string;
        phase?: string;
        all?: boolean;
        dryRun?: boolean;
        yes?: boolean;
      }) => {
        const workspace_root = get_workspace_root(program);
        const dry_run = cmd_opts.dryRun === true;
        if (!dry_run && !cmd_opts.yes && process.stdin.isTTY && process.stdout.isTTY) {
          const preview = handshake_artifacts(workspace_root, {
            id: cmd_opts.id,
            phase: cmd_opts.phase,
            all: cmd_opts.all,
            dry_run: true,
          });
          if (preview.updated_ids.length > 1) {
            const confirmed = await confirm_multi_handshake(preview.updated_ids);
            if (!confirmed) {
              console.log('Handshake cancelled.');
              return;
            }
          }
        }
        const result = handshake_artifacts(workspace_root, {
          id: cmd_opts.id,
          phase: cmd_opts.phase,
          all: cmd_opts.all,
          dry_run,
        });
        console.log(
          is_json_mode(program) ? JSON.stringify(result, null, 2) : format_handshake_result(result),
        );
      },
    );

  program
    .command('export')
    .description('Export Markdown stakeholder report, interactive HTML overview, or resolved graph JSON')
    .option('--format <format>', 'Output format: md, html, json, or all', 'md')
    .option('--out <path>', 'Relative output file path (or output directory for --format all)')
    .option('--json-out <path>', 'Relative JSON graph output path (for json or all)')
    .option('--split-vendor', 'Write sibling vendor/ assets instead of a single standalone HTML file')
    .option(
      '--junit <path>',
      'Standard JUnit XML test report (Vitest, pytest, Go, Rust, etc.) for Markdown, JSON, and HTML exports',
    )
    .action(
      (cmd_opts: {
        format: string;
        out?: string;
        jsonOut?: string;
        splitVendor?: boolean;
        junit?: string;
      }) => {
        const result = export_stakeholder_report(get_workspace_root(program), {
          format: cmd_opts.format as export_format,
          out: cmd_opts.out,
          json_out: cmd_opts.jsonOut,
          split_vendor: cmd_opts.splitVendor === true,
          junit_path: cmd_opts.junit,
        });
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
