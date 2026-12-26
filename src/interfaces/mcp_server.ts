#!/usr/bin/env node
import { readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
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
  format_file_impact_markdown,
  format_impact_markdown,
} from './formatters.js';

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

export const mcp_tool_definitions = [
  {
    name: 'specloom_init',
    description: 'Scaffold .specloom/ phase directories, schemas, and portable skills',
    inputSchema: {
      type: 'object',
      properties: {
        dir: { type: 'string' },
        harness: {
          type: 'array',
          items: { type: 'string', enum: ['claude', 'cursor', 'copilot', 'all'] },
          description: 'Optional IDE harness adapters to scaffold',
        },
      },
    },
  },
  {
    name: 'specloom_status',
    description: 'Return phase handshake counts, drift IDs, and verification readiness rollup',
    inputSchema: {
      type: 'object',
      properties: {
        dir: { type: 'string' },
        junit_path: {
          type: 'string',
          description: 'Optional standard JUnit XML test report (Vitest, pytest, Go, Rust, etc.)',
        },
      },
    },
  },
  {
    name: 'specloom_check',
    description: 'Validate schemas, references, sequence connectivity, and coverage gaps',
    inputSchema: {
      type: 'object',
      properties: {
        dir: { type: 'string' },
        strict: { type: 'boolean' },
        lint: {
          type: 'boolean',
          description:
            'Run non-blocking STE language, criteria count (3-5), and .specloom/terms.yaml glossary checks',
        },
        junit_path: {
          type: 'string',
          description:
            'Optional standard JUnit XML test report (Vitest, pytest, Go, Rust, etc.); fails strict mode on failed or 0-case chains',
        },
      },
    },
  },
  {
    name: 'specloom_context',
    description: 'Assemble a minimal, self-contained context_pack for a target artifact ID',
    inputSchema: {
      type: 'object',
      properties: {
        dir: { type: 'string' },
        id: { type: 'string' },
        format: { type: 'string', enum: ['json', 'md'] },
        slice: { type: 'string' },
      },
      required: ['id'],
    },
  },
  {
    name: 'specloom_impact',
    description: 'Compute upstream/downstream blast radius for an artifact ID or reverse impact from changed files',
    inputSchema: {
      type: 'object',
      properties: {
        dir: { type: 'string' },
        id: { type: 'string' },
        files: {
          type: 'array',
          items: { type: 'string' },
          description: 'Changed repository file paths for reverse impact lookup',
        },
        changed: {
          type: 'boolean',
          description: 'Inspect git working tree changes (and optional base ref diff)',
        },
        base: {
          type: 'string',
          description: 'Optional git base ref for diff when changed=true',
        },
        format: {
          type: 'string',
          enum: ['json', 'md'],
          description: 'Output format: json (default) or PR-ready Markdown (md)',
        },
        junit_path: {
          type: 'string',
          description: 'Optional standard JUnit XML test report (Vitest, pytest, Go, Rust, etc.) for Markdown output',
        },
      },
    },
  },
  {
    name: 'specloom_handshake',
    description: 'Record SHA-256 handshake hashes on draft or modified artifacts',
    inputSchema: {
      type: 'object',
      properties: {
        dir: { type: 'string' },
        id: { type: 'string' },
        phase: {
          type: 'string',
          description: `Exact phase filter (${valid_phase_help_text})`,
        },
        all: { type: 'boolean' },
        dry_run: { type: 'boolean' },
      },
    },
  },
  {
    name: 'specloom_export',
    description: 'Export Markdown stakeholder report, interactive offline HTML overview, or resolved graph JSON',
    inputSchema: {
      type: 'object',
      properties: {
        dir: { type: 'string' },
        format: { type: 'string', enum: ['md', 'html', 'json', 'all'] },
        out: { type: 'string' },
        json_out: { type: 'string' },
        split_vendor: {
          type: 'boolean',
          description: 'Write sibling vendor/ folder instead of standalone single-file HTML (default: false)',
        },
        junit_path: {
          type: 'string',
          description: 'Optional JUnit XML test report path to include pass/fail results in exports',
        },
      },
    },
  },
  {
    name: 'specloom_onboard',
    description: 'Scaffold an incremental specification slice for targeted existing code paths',
    inputSchema: {
      type: 'object',
      properties: {
        dir: { type: 'string' },
        paths: { type: 'array', items: { type: 'string' } },
        name: { type: 'string' },
      },
      required: ['paths', 'name'],
    },
  },
  {
    name: 'specloom_upgrade',
    description: 'Refresh bundled schemas and portable skills without touching .specloom/ specs',
    inputSchema: {
      type: 'object',
      properties: {
        dir: { type: 'string' },
        harness: {
          type: 'array',
          items: { type: 'string', enum: ['claude', 'cursor', 'copilot', 'all'] },
          description: 'Optional IDE harness adapters to refresh',
        },
      },
    },
  },
];

/**
 * Executes a stateless SpecLoom MCP tool call against the target workspace directory.
 */
export function execute_mcp_tool(
  tool_name: string,
  args: Record<string, unknown> = {},
  default_dir: string = process.cwd(),
): { text: string; is_error: boolean } {
  const workspace_root = typeof args.dir === 'string' && args.dir ? resolve(args.dir) : default_dir;

  try {
    if (tool_name === 'specloom_init') {
      const harness = Array.isArray(args.harness)
        ? (args.harness.map(String) as harness_target[])
        : undefined;
      const result = init_workspace(workspace_root, { harness });
      return { text: JSON.stringify(result, null, 2), is_error: false };
    }
    if (tool_name === 'specloom_upgrade') {
      const harness = Array.isArray(args.harness)
        ? (args.harness.map(String) as harness_target[])
        : undefined;
      const result = upgrade_workspace(workspace_root, { harness });
      return { text: JSON.stringify(result, null, 2), is_error: false };
    }
    if (tool_name === 'specloom_check') {
      const junit_path =
        typeof args.junit_path === 'string' && args.junit_path ? args.junit_path : undefined;
      const coverage_gaps = compute_coverage_gaps(workspace_root);
      const junit = evaluate_workspace_junit(workspace_root, junit_path);
      const report = validate_workspace(workspace_root, {
        strict: args.strict === true,
        coverage_gaps,
        lint: args.lint === true,
        junit_results: junit.junit_results,
        junit_summary: junit.junit_summary,
      });
      return { text: JSON.stringify(report, null, 2), is_error: !report.ok };
    }
    if (tool_name === 'specloom_status') {
      const junit_path =
        typeof args.junit_path === 'string' && args.junit_path ? args.junit_path : undefined;
      const coverage_gaps = compute_coverage_gaps(workspace_root);
      const report = validate_workspace(workspace_root, { coverage_gaps });
      const rollup = compute_readiness_rollup(workspace_root, { junit_path });
      const stale_children = compute_stale_children(workspace_root);
      const open_decisions = collect_open_decisions(workspace_root);
      const delivery_progress = compute_delivery_progress(workspace_root, { junit_path });
      return {
        text: JSON.stringify(
          { report, rollup, stale_children, open_decisions, delivery_progress },
          null,
          2,
        ),
        is_error: false,
      };
    }
    if (tool_name === 'specloom_context') {
      const id = String(args.id ?? '');
      if (!id) throw new Error('Missing required parameter "id"');
      const slice = typeof args.slice === 'string' && args.slice ? args.slice : undefined;
      const pack = assemble_context_pack(workspace_root, id, { slice });
      const text =
        args.format === 'md' ? render_context_pack_markdown(pack) : JSON.stringify(pack, null, 2);
      return { text, is_error: false };
    }
    if (tool_name === 'specloom_impact') {
      const arg_files = Array.isArray(args.files) ? args.files.map(String) : [];
      const use_changed = args.changed === true;
      const use_md = args.format === 'md';
      const junit_path =
        typeof args.junit_path === 'string' && args.junit_path ? args.junit_path : undefined;
      if (use_changed || arg_files.length > 0) {
        const base_ref = typeof args.base === 'string' && args.base ? args.base : undefined;
        const files = [
          ...(use_changed ? list_git_changed_files(workspace_root, base_ref) : []),
          ...arg_files,
        ];
        const file_impact = compute_files_impact(workspace_root, files);
        if (use_md) {
          const junit = evaluate_workspace_junit(workspace_root, junit_path);
          const drift_ids = validate_workspace(workspace_root).drift_ids;
          return {
            text: format_file_impact_markdown(file_impact, {
              drift_ids,
              junit_results: junit.junit_results,
              junit_summary: junit.junit_summary,
            }),
            is_error: false,
          };
        }
        return { text: JSON.stringify(file_impact, null, 2), is_error: false };
      }
      const id = String(args.id ?? '');
      if (!id) throw new Error('Provide "id", "files", or "changed: true"');
      const impact = compute_impact(workspace_root, id);
      return {
        text: use_md ? format_impact_markdown(impact) : JSON.stringify(impact, null, 2),
        is_error: false,
      };
    }
    if (tool_name === 'specloom_handshake') {
      const result = handshake_artifacts(workspace_root, {
        id: typeof args.id === 'string' ? args.id : undefined,
        phase: typeof args.phase === 'string' ? args.phase : undefined,
        all: args.all === true,
        dry_run: args.dry_run === true,
      });
      return { text: JSON.stringify(result, null, 2), is_error: false };
    }
    if (tool_name === 'specloom_export') {
      const format = typeof args.format === 'string' ? (args.format as export_format) : undefined;
      const out = typeof args.out === 'string' ? args.out : undefined;
      const json_out = typeof args.json_out === 'string' ? args.json_out : undefined;
      const split_vendor = args.split_vendor === true;
      const junit_path =
        typeof args.junit_path === 'string' && args.junit_path ? args.junit_path : undefined;
      const result = export_stakeholder_report(workspace_root, {
        format,
        out,
        json_out,
        split_vendor,
        junit_path,
      });
      return { text: JSON.stringify(result, null, 2), is_error: false };
    }
    if (tool_name === 'specloom_onboard') {
      const paths = Array.isArray(args.paths) ? args.paths.map(String) : [];
      const slice_name = String(args.name ?? '');
      if (paths.length === 0 || !slice_name) {
        throw new Error('Parameters "paths" and "name" are required');
      }
      const result = onboard_target_slice(workspace_root, paths, slice_name);
      return { text: JSON.stringify(result, null, 2), is_error: false };
    }
    throw new Error(`Unknown tool: ${tool_name}`);
  } catch (error) {
    return {
      text: error instanceof Error ? error.message : String(error),
      is_error: true,
    };
  }
}

/**
 * Starts the stateless stdio MCP server for SpecLoom.
 */
export async function start_mcp_server(default_dir: string = process.cwd()): Promise<void> {
  const server = new Server(
    { name: 'specloom-mcp', version: read_package_version() },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: mcp_tool_definitions,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const tool_args = (request.params.arguments ?? {}) as Record<string, unknown>;
    const outcome = execute_mcp_tool(request.params.name, tool_args, default_dir);
    return {
      content: [{ type: 'text', text: outcome.text }],
      isError: outcome.is_error,
    };
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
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
  const dir_idx = process.argv.indexOf('--dir');
  const default_dir =
    dir_idx !== -1 && process.argv[dir_idx + 1] ? resolve(process.argv[dir_idx + 1]) : process.cwd();
  start_mcp_server(default_dir).catch((err: unknown) => {
    console.error('Fatal MCP error:', err);
    process.exit(1);
  });
}
