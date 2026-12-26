import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import Ajv2020Module from 'ajv/dist/2020.js';
import { parse as parse_yaml } from 'yaml';
import { apply_handshake_to_markdown } from '../domain/hasher.js';
import { parse_spec_file } from '../domain/parser.js';
import {
  type artifact_type,
  type coverage_gap,
  type delivery_state,
  type fchain_delivery_state,
  type handshake_result,
  type handshake_status,
  type harness_target,
  type init_result,
  type junit_chain_result,
  type junit_summary,
  type parsed_artifact,
  type pcomp_delivery_state,
  phase_alias_map,
  phase_directory_map,
  type progress_entry,
  type progress_load_result,
  type project_overview,
  required_headings_map,
  schema_filename_map,
  type upgrade_result,
  type validation_advisory,
  type validation_error,
  type validation_report,
} from '../domain/types.js';
import {
  load_bundled_schemas,
  load_bundled_skills,
  path_exists,
  read_spec_files,
  resolve_package_root,
  write_spec_file,
} from '../storage/workspace_store.js';

type ajv_validate_fn = ((data: unknown) => boolean) & {
  errors?: { instancePath?: string; message?: string }[] | null;
};

type ajv_instance = {
  compile: (schema: Record<string, unknown>) => ajv_validate_fn;
};

const default_sequence_actors = [
  'human_operator',
  'ai_coding_agent',
  'ai_orchestrator',
  'ci_runner',
];

function create_ajv_instance(): ajv_instance {
  const ajv_ctor = ((Ajv2020Module as unknown as { default?: unknown }).default ??
    Ajv2020Module) as new (options: Record<string, unknown>) => ajv_instance;
  return new ajv_ctor({ allErrors: true, strict: false });
}

function is_allowed_bce_edge(role_a: string, role_b: string): boolean {
  if (role_a === 'actor') return role_b === 'interface';
  if (role_a === 'interface') return role_b === 'actor' || role_b === 'controller';
  if (role_a === 'controller') {
    return role_b === 'controller' || role_b === 'interface' || role_b === 'storage';
  }
  if (role_a === 'storage') return role_b === 'controller';
  return false;
}

function is_allowed_bce_role_sets(roles_a: Set<string>, roles_b: Set<string>): boolean {
  for (const role_a of roles_a) {
    for (const role_b of roles_b) {
      if (is_allowed_bce_edge(role_a, role_b)) {
        return true;
      }
    }
  }
  return false;
}

type sequence_request_edge = {
  src: string;
  dst: string;
  msg: string;
};

type parsed_sequence_block = {
  level: 'logical' | 'physical';
  participants: string[];
  request_edges: sequence_request_edge[];
};

function check_sequence_diagrams(
  artifact: parsed_artifact,
  effective_roles_by_id: Map<string, Set<string>>,
  known_actors: Set<string>,
  errors: validation_error[],
): parsed_sequence_block[] {
  const sequence_regex = /```mermaid\r?\nsequenceDiagram\r?\n([\s\S]*?)```/g;
  const matches = [...artifact.body.matchAll(sequence_regex)];
  if (matches.length === 0) {
    return [];
  }

  const stage = artifact.frontmatter.refinement_stage ?? 'logical_draft';
  const parsed_blocks: parsed_sequence_block[] = [];
  let total_edge_count = 0;

  for (const mermaid_match of matches) {
    const raw_lines = mermaid_match[1]
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    let declared_level: 'logical' | 'physical' | null = null;
    const lines: string[] = [];
    for (const line of raw_lines) {
      if (line.startsWith('%%')) {
        const level_match = line.match(/^%%\s*level:\s*(logical|physical)\s*$/i);
        if (level_match && declared_level === null) {
          declared_level = level_match[1].toLowerCase() as 'logical' | 'physical';
        }
        continue;
      }
      lines.push(line);
    }

    const participant_roles = new Map<string, Set<string>>();
    const participants: string[] = [];
    const request_edges: sequence_request_edge[] = [];
    let has_lcomp = false;
    let has_pcomp = false;

    for (const line of lines) {
      const participant_match = line.match(/^participant\s+([a-z0-9_]+)(?:\s+as\s+[a-z0-9_]+)?$/);
      if (participant_match) {
        const pid = participant_match[1];
        participants.push(pid);
        if (known_actors.has(pid)) {
          participant_roles.set(pid, new Set(['actor']));
        } else if (effective_roles_by_id.has(pid)) {
          participant_roles.set(pid, effective_roles_by_id.get(pid)!);
          if (pid.startsWith('lcomp_')) has_lcomp = true;
          if (pid.startsWith('pcomp_')) has_pcomp = true;
        } else {
          errors.push({
            file: artifact.relative_path,
            artifact_id: artifact.id,
            code: 'unknown_sequence_participant',
            message: `Unknown participant "${pid}" in sequence diagram`,
          });
        }
        continue;
      }

      const edge_match = line.match(/^([a-z0-9_]+)\s*(->>|-->>)\s*([a-z0-9_]+)\s*:\s*(.+)$/);
      if (edge_match) {
        total_edge_count += 1;
        const src = edge_match[1];
        const arrow = edge_match[2];
        const dst = edge_match[3];
        const msg = edge_match[4].trim();
        const src_roles = participant_roles.get(src);
        const dst_roles = participant_roles.get(dst);
        if (!src_roles || !dst_roles) {
          errors.push({
            file: artifact.relative_path,
            artifact_id: artifact.id,
            code: 'undeclared_sequence_participant',
            message: `Undeclared participant in sequence edge: "${line}"`,
          });
        } else if (!is_allowed_bce_role_sets(src_roles, dst_roles)) {
          errors.push({
            file: artifact.relative_path,
            artifact_id: artifact.id,
            code: 'bce_connectivity_violation',
            message: `Illegal sequence interaction (${[...src_roles].join('|')} -> ${[...dst_roles].join('|')}): "${line}"`,
          });
        }
        if (arrow === '->>') {
          request_edges.push({ src, dst, msg });
        }
      }
    }

    if (has_lcomp && has_pcomp) {
      errors.push({
        file: artifact.relative_path,
        artifact_id: artifact.id,
        code: 'mixed_sequence_level',
        message: 'Sequence diagram cannot mix logical (lcomp_*) and physical (pcomp_*) participants',
      });
    } else if (declared_level === 'logical' && has_pcomp) {
      errors.push({
        file: artifact.relative_path,
        artifact_id: artifact.id,
        code: 'mixed_sequence_level',
        message: 'Sequence diagram marked "%% level: logical" contains physical (pcomp_*) participants',
      });
    } else if (declared_level === 'physical' && has_lcomp) {
      errors.push({
        file: artifact.relative_path,
        artifact_id: artifact.id,
        code: 'mixed_sequence_level',
        message: 'Sequence diagram marked "%% level: physical" contains logical (lcomp_*) participants',
      });
    }

    const level: 'logical' | 'physical' =
      declared_level ??
      (has_lcomp
        ? 'logical'
        : has_pcomp
          ? 'physical'
          : stage === 'logical_draft'
            ? 'logical'
            : 'physical');

    parsed_blocks.push({ level, participants, request_edges });
  }

  if ((stage === 'physical_refined' || stage === 'verified') && total_edge_count === 0) {
    errors.push({
      file: artifact.relative_path,
      artifact_id: artifact.id,
      code: 'empty_sequence_diagram',
      message: `Sequence diagram for ${stage} chain must contain at least one interaction edge`,
    });
  }

  return parsed_blocks;
}

const criteria_heading_by_type: Partial<Record<artifact_type, string>> = {
  operational_capability: '## Mission Acceptance Checks',
  system_capability: '## System Acceptance Criteria',
  functional_chain: '## Verification Criteria',
};

function escape_regex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function strip_fenced_blocks(body: string): string {
  return body.replace(/```[\s\S]*?```/g, '');
}

export const CONTEXT_BUDGET_WARN_TOKENS = 8000;

/**
 * Runs non-blocking STE sentence length (<=25 words), checklist count (3-5),
 * `.specloom/terms.yaml` lint checks, and context-pack token budget checks.
 */
export function lint_workspace(
  workspace_root: string,
  parsed_artifacts?: parsed_artifact[],
  options: { context_budget_tokens?: number } = {},
): validation_advisory[] {
  const artifacts = parsed_artifacts ?? parse_all_artifacts(workspace_root);
  const warnings: validation_advisory[] = [];
  const budget_threshold = options.context_budget_tokens ?? CONTEXT_BUDGET_WARN_TOKENS;
  const art_by_id = new Map(artifacts.filter((a) => !a.parse_error).map((a) => [a.id, a]));

  const terms_path = join(workspace_root, '.specloom', 'terms.yaml');
  let banned_terms: string[] = [];
  let preferred_terms: Record<string, string> = {};
  if (existsSync(terms_path)) {
    try {
      const parsed_terms = parse_yaml(readFileSync(terms_path, 'utf8')) as {
        banned?: unknown;
        preferred?: unknown;
      } | null;
      if (parsed_terms && Array.isArray(parsed_terms.banned)) {
        banned_terms = parsed_terms.banned.map(String).filter(Boolean);
      }
      if (
        parsed_terms &&
        parsed_terms.preferred &&
        typeof parsed_terms.preferred === 'object' &&
        !Array.isArray(parsed_terms.preferred)
      ) {
        for (const [k, v] of Object.entries(parsed_terms.preferred as Record<string, unknown>)) {
          if (typeof v === 'string' && v.trim()) {
            preferred_terms[k] = v;
          }
        }
      }
    } catch {
      // Ignore malformed terms.yaml in advisory lint
    }
  }

  for (const artifact of artifacts) {
    if (artifact.parse_error) continue;

    const criteria_heading = criteria_heading_by_type[artifact.type];
    if (criteria_heading) {
      const count = (artifact.checklists[criteria_heading] ?? []).length;
      if (count < 3 || count > 5) {
        warnings.push({
          file: artifact.relative_path,
          artifact_id: artifact.id,
          code: 'lint_criteria_count',
          message: `${criteria_heading} has ${count} checklist items (expected 3 to 5)`,
        });
      }
    }

    const prose_only = strip_fenced_blocks(artifact.body);
    const prose_lines = prose_only
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('|'))
      .map((l) =>
        l
          .replace(/^(?:[-*]|\d+\.)\s+(?:\[[ xX]\]\s+)?/, '')
          .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'),
      );

    for (const line of prose_lines) {
      const sentences = line
        .split(/[.!?]+(?:\s+|$)/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const sentence of sentences) {
        const words = sentence.split(/\s+/).filter(Boolean);
        if (words.length > 25) {
          warnings.push({
            file: artifact.relative_path,
            artifact_id: artifact.id,
            code: 'lint_sentence_too_long',
            message: `Sentence has ${words.length} words (max 25): "${sentence.slice(0, 60)}..."`,
          });
        }
      }
    }

    const term_haystack = `${artifact.title}\n${prose_only}`;
    for (const banned of banned_terms) {
      const rx = new RegExp(`\\b${escape_regex(banned)}\\b`, 'i');
      if (rx.test(term_haystack)) {
        warnings.push({
          file: artifact.relative_path,
          artifact_id: artifact.id,
          code: 'lint_banned_term',
          message: `Uses banned term "${banned}" from .specloom/terms.yaml`,
        });
      }
    }
    for (const [discouraged, preferred] of Object.entries(preferred_terms)) {
      const rx = new RegExp(`\\b${escape_regex(discouraged)}\\b`, 'i');
      if (rx.test(term_haystack)) {
        warnings.push({
          file: artifact.relative_path,
          artifact_id: artifact.id,
          code: 'lint_preferred_term',
          message: `Uses "${discouraged}" (prefer "${preferred}" per .specloom/terms.yaml)`,
        });
      }
    }

    if (artifact.type === 'physical_component' || artifact.type === 'functional_chain') {
      const slice_ids = new Set<string>([artifact.id]);
      for (const rel_id of [
        ...(artifact.frontmatter.logical_components ?? []),
        ...(artifact.frontmatter.physical_components ?? []),
        ...(artifact.type === 'physical_component' ? (artifact.frontmatter.depends_on ?? []) : []),
        ...(artifact.frontmatter.realizes ?? []),
      ]) {
        if (art_by_id.has(rel_id)) slice_ids.add(rel_id);
      }
      let total_chars = 0;
      for (const sid of slice_ids) {
        const s_art = art_by_id.get(sid);
        if (s_art) total_chars += s_art.title.length + s_art.body.length + 120;
      }
      const estimated_tokens = Math.ceil(total_chars / 4);
      if (estimated_tokens > budget_threshold) {
        warnings.push({
          file: artifact.relative_path,
          artifact_id: artifact.id,
          code: 'context_budget_exceeded',
          message: `Estimated slice context pack is ~${estimated_tokens} tokens (recommended max ${budget_threshold})`,
        });
      }
    }
  }

  return warnings;
}

const valid_pcomp_states = new Set<pcomp_delivery_state>([
  'not_started',
  'in_progress',
  'implemented',
]);

const valid_fchain_states = new Set<fchain_delivery_state>([
  'not_started',
  'in_progress',
  'verified',
]);

/**
 * Loads optional `.specloom/progress.yaml` without throwing on missing or malformed files.
 */
export function load_progress_file(workspace_root: string): progress_load_result {
  const rel_file = '.specloom/progress.yaml';
  const abs_file = join(workspace_root, '.specloom', 'progress.yaml');
  if (!existsSync(abs_file)) {
    return { exists: false, file: rel_file, entries: {} };
  }

  let raw_data: unknown;
  try {
    const parsed = parse_yaml(readFileSync(abs_file, 'utf8'));
    raw_data = parsed === null || parsed === undefined ? {} : parsed;
  } catch (err) {
    return {
      exists: true,
      file: rel_file,
      entries: {},
      parse_error: err instanceof Error ? err.message : String(err),
    };
  }

  const entries: Record<string, progress_entry> = {};
  if (raw_data && typeof raw_data === 'object' && !Array.isArray(raw_data)) {
    for (const [id, raw_val] of Object.entries(raw_data as Record<string, unknown>)) {
      if (raw_val && typeof raw_val === 'object' && !Array.isArray(raw_val)) {
        const obj = raw_val as { state?: unknown; note?: unknown };
        const state_str = typeof obj.state === 'string' ? obj.state : '';
        const is_valid_state =
          (id.startsWith('pcomp_') && valid_pcomp_states.has(state_str as pcomp_delivery_state)) ||
          (id.startsWith('fchain_') && valid_fchain_states.has(state_str as fchain_delivery_state));
        if (is_valid_state) {
          entries[id] =
            typeof obj.note === 'string' && obj.note.trim().length > 0
              ? { state: state_str as delivery_state, note: obj.note }
              : { state: state_str as delivery_state };
        }
      }
    }
  }

  return {
    exists: true,
    file: rel_file,
    entries,
    raw_data,
  };
}

const agents_start_marker = '<!-- specloom:start -->';
const agents_end_marker = '<!-- specloom:end -->';

/**
 * Reads optional `.specloom/overview.md` providing high-level project summary and tagline.
 */
export function load_project_overview(workspace_root: string): project_overview | undefined {
  const rel_file = '.specloom/overview.md';
  const abs_file = join(workspace_root, '.specloom', 'overview.md');
  if (!existsSync(abs_file)) {
    return undefined;
  }

  const raw = readFileSync(abs_file, 'utf8');
  let name = '';
  let tagline: string | undefined;
  let body = raw;

  const fm_match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (fm_match) {
    try {
      const parsed = parse_yaml(fm_match[1]) as Record<string, unknown> | null;
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.name === 'string' && parsed.name.trim()) {
          name = parsed.name.trim();
        }
        if (typeof parsed.tagline === 'string' && parsed.tagline.trim()) {
          tagline = parsed.tagline.trim();
        }
      }
    } catch {
      // Keep default fallback values if YAML frontmatter is malformed
    }
    body = fm_match[2];
  }

  return {
    name: name || basename(workspace_root),
    ...(tagline ? { tagline } : {}),
    body: body.trim(),
    file: rel_file,
  };
}

function build_default_overview(workspace_root: string): string {
  let pkg_name = '';
  let pkg_desc = '';
  const pkg_path = join(workspace_root, 'package.json');
  if (existsSync(pkg_path)) {
    try {
      const pkg = JSON.parse(readFileSync(pkg_path, 'utf8')) as {
        name?: unknown;
        description?: unknown;
      };
      if (typeof pkg.name === 'string' && pkg.name.trim()) pkg_name = pkg.name.trim();
      if (typeof pkg.description === 'string' && pkg.description.trim()) {
        pkg_desc = pkg.description.trim();
      }
    } catch {
      // Ignore malformed package.json
    }
  }

  const project_name = pkg_name || basename(workspace_root);
  const tagline = pkg_desc || 'High-level system boundaries and Arcadia specifications';
  return `---
name: ${project_name}
tagline: ${tagline}
---

## What It Is
Describe what this system does, who uses it, and the core problem it solves in 2–3 sentences.

## Scope & Boundaries
- **In scope:** Core capabilities covered by \`.specloom/\`.
- **Out of scope:** Adjacent systems or legacy areas excluded from this baseline.
`;
}

function to_prefixed_skill_content(skill_dir: string, content: string): string {
  return content.replace(
    /^(---\r?\n[\s\S]*?\bname:\s*)([^\r\n]+)/,
    (_match, prefix: string) => `${prefix}specloom_${skill_dir}`,
  );
}

const github_agent_rel_path = '.github/agents/specloom.agent.md';
const valid_harness_targets = new Set<harness_target>(['claude', 'cursor', 'copilot', 'all']);

interface slash_command_spec {
  slug: string;
  description: string;
  body: string;
}

function build_slash_commands(): slash_command_spec[] {
  return [
    {
      slug: 'specloom-draft',
      description: 'Draft or refine a SpecLoom phase artifact and halt for human handshake.',
      body: `Read \`AGENTS.md\` and the matching skill under \`.agents/skills/specloom_*/SKILL.md\` before editing specs.

1. Inspect existing \`.specloom/\` artifacts and \`.specloom/overview.md\`.
2. **Challenge Before Drafting:** Surface 2–3 concrete edge cases, failure modes, or boundary risks before finalizing drafts. Record unresolved choices in \`open_decisions\`.
3. Write or update Markdown + YAML files using strict \`snake_case\` IDs and ASD-STE100 prose.
4. Run \`specloom check --lint\` and summarize the drafted files.
5. **Halt for explicit human confirmation** before running \`specloom handshake\`.`,
    },
    {
      slug: 'specloom-slice',
      description: 'Implement and test one unblocked SpecLoom vertical slice safely.',
      body: `Read \`AGENTS.md\` and \`.agents/skills/specloom_orchestrator/SKILL.md\`.

1. Run \`specloom status --progress\` to pick an unblocked \`pcomp_*\` or \`fchain_*\` slice.
2. Load minimal context with \`specloom context <id> --format md\` (watch reported \`~N tokens\`).
3. Edit only owned \`code_paths\` and write or update tests in \`test_paths\`.
4. Run native tests and \`specloom check\` (pass \`--junit <path>\` when JUnit XML output exists).
5. Update \`.specloom/progress.yaml\` directly for \`pcomp_*\` / \`fchain_*\` state and notes.`,
    },
    {
      slug: 'specloom-impact',
      description: 'Check reverse code-to-spec impact, drift, and lint before merging.',
      body: `Read \`AGENTS.md\`.

1. Run \`specloom impact --changed --format md\` (or pass \`--files <paths...>\` / \`--junit <path>\`).
2. Run \`specloom check --lint\` to catch drift, broken links, or slice token budget advisories.
3. Report affected \`pcomp_*\`, \`fchain_*\`, \`test_paths\`, upstream contracts, and any un-handshaked drift.`,
    },
  ];
}

function resolve_harness_targets(
  workspace_root: string,
  requested?: harness_target[],
): Set<'claude' | 'cursor' | 'copilot'> {
  const resolved = new Set<'claude' | 'cursor' | 'copilot'>();

  if (requested) {
    for (const raw_target of requested) {
      if (!valid_harness_targets.has(raw_target)) {
        throw new Error(
          `Invalid --harness target "${raw_target}". Valid values: claude, cursor, copilot, all`,
        );
      }
      if (raw_target === 'all') {
        resolved.add('claude');
        resolved.add('cursor');
        resolved.add('copilot');
      } else {
        resolved.add(raw_target);
      }
    }
  }

  if (existsSync(join(workspace_root, '.claude'))) resolved.add('claude');
  if (existsSync(join(workspace_root, '.cursor'))) resolved.add('cursor');
  if (existsSync(join(workspace_root, '.github', 'prompts'))) resolved.add('copilot');

  return resolved;
}

function build_harness_files(
  targets: Set<'claude' | 'cursor' | 'copilot'>,
): { rel_path: string; content: string }[] {
  const files: { rel_path: string; content: string }[] = [];
  const commands = build_slash_commands();

  if (targets.has('claude')) {
    for (const cmd of commands) {
      files.push({
        rel_path: `.claude/commands/${cmd.slug}.md`,
        content: `---\ndescription: ${cmd.description}\n---\n\n${cmd.body}\n`,
      });
    }
  }

  if (targets.has('cursor')) {
    files.push({
      rel_path: '.cursor/rules/specloom.mdc',
      content: `---\ndescription: SpecLoom architecture governance and workflow rules\nalwaysApply: true\n---\n\nFollow \`AGENTS.md\` at the repository root for all SpecLoom work.\nLoad matching skills from \`.agents/skills/specloom_*/SKILL.md\` before authoring phase specs or coordinating parallel slices.\nNever run \`specloom handshake\` without explicit human confirmation.\n`,
    });
    for (const cmd of commands) {
      files.push({
        rel_path: `.cursor/commands/${cmd.slug}.md`,
        content: `# ${cmd.slug}\n\n${cmd.description}\n\n${cmd.body}\n`,
      });
    }
  }

  if (targets.has('copilot')) {
    for (const cmd of commands) {
      files.push({
        rel_path: `.github/prompts/${cmd.slug}.prompt.md`,
        content: `---\nmode: agent\ndescription: ${cmd.description}\n---\n\n${cmd.body}\n`,
      });
    }
  }

  return files;
}

function build_agents_md_block(): string {
  return `${agents_start_marker}
## SpecLoom Specification & Delivery Workflow
- **Source of truth:** Arcadia specs live in \`.specloom/\` (\`01_operational_capabilities\` .. \`05_functional_chains\`), with optional \`.specloom/overview.md\` and \`.specloom/progress.yaml\`.
- **Inspect & slice first:** Run \`specloom status --progress\` for topological build waves and parallel-ready modules, then load minimal slice context with \`specloom context <id> --format md\` (check reported \`~N tokens\`).
- **Reverse code-to-spec impact:** Run \`specloom impact --changed\` (or \`--files <paths...>\`; add \`--format md\` for PR comments) before editing or merging to inspect affected specs.
- **Validate & verify:** Run \`specloom check\` before finishing any code or spec task (and \`specloom check --lint\` for STE prose and \`>8000\`-token slice budget advisories). Pass \`--junit <path>\` (standard JUnit XML from Vitest, pytest, Go, Rust, etc.) to \`check --strict\`, \`status\`, or \`export\` when test reports exist.
- **Human handshakes:** Never run \`specloom handshake\` without explicit human confirmation.
- **Decisions & progress:** Record settled \`open_decisions\` with \`resolution\` (and optional \`resolved_at\`) instead of deleting them. Update \`.specloom/progress.yaml\` directly for modules (\`pcomp_*\`: \`not_started | in_progress | implemented\`) and automated chain tests (\`fchain_*\`: \`not_started | in_progress | verified\`).
- **Native skills & adapters:** Use \`.agents/skills/specloom_*/SKILL.md\` when authoring phase artifacts or coordinating parallel workers. VS Code / GitHub Copilot can select \`.github/agents/specloom.agent.md\`, and \`specloom init/upgrade --harness claude|cursor|copilot|all\` adds thin slash-command wrappers.
${agents_end_marker}`;
}

function build_github_agent_md(): string {
  return `---
name: SpecLoom
description: Specification-driven architect and delivery assistant following SpecLoom Arcadia specs, human handshakes, and minimal context packs.
---

Follow \`AGENTS.md\` at the repository root as the primary workflow guide for SpecLoom.

## Core Rules
- **Inspect & slice first:** Run \`specloom status --progress\` for build waves and parallel-ready modules, then load slice context with \`specloom context <id> --format md\` (watch reported \`~N tokens\`).
- **Reverse impact:** Run \`specloom impact --changed\` (or \`--files <paths...>\`; add \`--format md\` for PR comments) to see which specs changed code affects.
- **Validate & verify:** Run \`specloom check\` before finishing tasks, \`specloom check --lint\` for STE prose and \`>8000\`-token budget advisories, and pass \`--junit <path>\` (standard JUnit XML from Vitest, pytest, Go, Rust, etc.) to \`check --strict\`, \`status\`, or \`export\`.
- **Human handshakes:** Never run \`specloom handshake\` without explicit human confirmation.
- **Decisions & progress:** Keep settled \`open_decisions\` by adding \`resolution\` (and optional \`resolved_at\`). Update \`.specloom/progress.yaml\` directly for \`pcomp_*\` and \`fchain_*\` status.

## Phase Skills
Load the matching skill before authoring or coordinating artifacts:
- \`.agents/skills/specloom_operational_capabilities/SKILL.md\`
- \`.agents/skills/specloom_system_capabilities/SKILL.md\`
- \`.agents/skills/specloom_logical_architecture/SKILL.md\`
- \`.agents/skills/specloom_physical_architecture/SKILL.md\`
- \`.agents/skills/specloom_functional_chains/SKILL.md\`
- \`.agents/skills/specloom_orchestrator/SKILL.md\`
`;
}

function upsert_agents_md(
  workspace_root: string,
  mode: 'init' | 'upgrade',
): 'created' | 'updated' | 'skipped' {
  const abs_path = join(workspace_root, 'AGENTS.md');
  const block = build_agents_md_block();

  if (!existsSync(abs_path)) {
    write_spec_file(abs_path, `# Agent Guidelines\n\n${block}\n`);
    return 'created';
  }

  const existing = readFileSync(abs_path, 'utf8');
  const start_idx = existing.indexOf(agents_start_marker);
  const end_idx = existing.indexOf(agents_end_marker);

  if (start_idx >= 0) {
    if (mode === 'init') {
      return 'skipped';
    }
    if (end_idx > start_idx) {
      const updated = `${existing.slice(0, start_idx)}${block}${existing.slice(end_idx + agents_end_marker.length)}`;
      write_spec_file(abs_path, updated);
      return 'updated';
    }
    return 'skipped';
  }

  const trimmed = existing.replace(/\s*$/, '');
  write_spec_file(abs_path, `${trimmed}\n\n${block}\n`);
  return 'updated';
}

/**
 * Initializes `.specloom/` phase folders, project overview, bundled schemas, native IDE skills,
 * `AGENTS.md`, `.github/agents/specloom.agent.md`, and optional harness adapters idempotently.
 */
export function init_workspace(
  workspace_root: string,
  options: { harness?: harness_target[] } = {},
): init_result {
  const harness_targets = resolve_harness_targets(workspace_root, options.harness);
  const specloom_dir = join(workspace_root, '.specloom');
  const created_dirs: string[] = [];
  const copied_files: string[] = [];
  const skipped_files: string[] = [];

  for (const phase_dir of Object.values(phase_directory_map)) {
    const abs_dir = join(specloom_dir, phase_dir);
    if (!existsSync(abs_dir)) {
      mkdirSync(abs_dir, { recursive: true });
      created_dirs.push(`.specloom/${phase_dir}`);
    }
  }

  const overview_abs = join(specloom_dir, 'overview.md');
  if (existsSync(overview_abs)) {
    skipped_files.push('.specloom/overview.md');
  } else {
    write_spec_file(overview_abs, build_default_overview(workspace_root));
    copied_files.push('.specloom/overview.md');
  }

  const package_root = resolve_package_root();
  const package_schemas = load_bundled_schemas();
  for (const [schema_name, schema_obj] of Object.entries(package_schemas)) {
    const target_path = join(workspace_root, 'schemas', schema_name);
    if (existsSync(target_path)) {
      skipped_files.push(`schemas/${schema_name}`);
    } else {
      const source_path = join(package_root, 'schemas', schema_name);
      const raw = existsSync(source_path)
        ? readFileSync(source_path, 'utf8')
        : `${JSON.stringify(schema_obj, null, 2)}\n`;
      write_spec_file(target_path, raw);
      copied_files.push(`schemas/${schema_name}`);
    }
  }

  const bundled_skills = load_bundled_skills();
  for (const [skill_rel, skill_content] of Object.entries(bundled_skills)) {
    const skill_dir = skill_rel.split('/')[0];
    const native_rel = `.agents/skills/specloom_${skill_dir}/SKILL.md`;
    const target_path = join(workspace_root, native_rel);
    if (existsSync(target_path)) {
      skipped_files.push(native_rel);
    } else {
      write_spec_file(target_path, to_prefixed_skill_content(skill_dir, skill_content));
      copied_files.push(native_rel);
    }
  }

  const agents_outcome = upsert_agents_md(workspace_root, 'init');
  if (agents_outcome === 'skipped') {
    skipped_files.push('AGENTS.md');
  } else {
    copied_files.push('AGENTS.md');
  }

  const github_agent_abs = join(workspace_root, github_agent_rel_path);
  if (existsSync(github_agent_abs)) {
    skipped_files.push(github_agent_rel_path);
  } else {
    write_spec_file(github_agent_abs, build_github_agent_md());
    copied_files.push(github_agent_rel_path);
  }

  for (const hfile of build_harness_files(harness_targets)) {
    const abs_path = join(workspace_root, hfile.rel_path);
    if (existsSync(abs_path)) {
      skipped_files.push(hfile.rel_path);
    } else {
      write_spec_file(abs_path, hfile.content);
      copied_files.push(hfile.rel_path);
    }
  }

  return {
    workspace_root,
    created_dirs,
    copied_files,
    skipped_files,
  };
}

/**
 * Refreshes bundled schemas, native `.agents/skills/`, `AGENTS.md`, `.github/agents/specloom.agent.md`,
 * and requested or detected harness adapters without touching `.specloom/` specs.
 */
export function upgrade_workspace(
  workspace_root: string,
  options: { harness?: harness_target[] } = {},
): upgrade_result {
  const harness_targets = resolve_harness_targets(workspace_root, options.harness);
  const package_root = resolve_package_root();
  const updated_files: string[] = [];

  const package_schemas = load_bundled_schemas();
  for (const [schema_name, schema_obj] of Object.entries(package_schemas)) {
    const source_path = join(package_root, 'schemas', schema_name);
    const raw = existsSync(source_path)
      ? readFileSync(source_path, 'utf8')
      : `${JSON.stringify(schema_obj, null, 2)}\n`;
    write_spec_file(join(workspace_root, 'schemas', schema_name), raw);
    updated_files.push(`schemas/${schema_name}`);
  }

  const bundled_skills = load_bundled_skills();
  for (const [skill_rel, skill_content] of Object.entries(bundled_skills)) {
    const skill_dir = skill_rel.split('/')[0];
    const native_rel = `.agents/skills/specloom_${skill_dir}/SKILL.md`;
    write_spec_file(
      join(workspace_root, native_rel),
      to_prefixed_skill_content(skill_dir, skill_content),
    );
    updated_files.push(native_rel);

    // Backwards compatibility: refresh legacy top-level skills/ if already present in workspace
    const legacy_rel = `skills/${skill_rel}`;
    if (existsSync(join(workspace_root, legacy_rel))) {
      write_spec_file(join(workspace_root, legacy_rel), skill_content);
      updated_files.push(legacy_rel);
    }
  }

  const agents_outcome = upsert_agents_md(workspace_root, 'upgrade');
  if (agents_outcome !== 'skipped') {
    updated_files.push('AGENTS.md');
  }

  write_spec_file(join(workspace_root, github_agent_rel_path), build_github_agent_md());
  updated_files.push(github_agent_rel_path);

  for (const hfile of build_harness_files(harness_targets)) {
    write_spec_file(join(workspace_root, hfile.rel_path), hfile.content);
    updated_files.push(hfile.rel_path);
  }

  return {
    workspace_root,
    updated_files,
  };
}

/**
 * Reads and parses all specification artifacts inside `.specloom/`.
 */
export function parse_all_artifacts(workspace_root: string): parsed_artifact[] {
  const raw_files = read_spec_files(workspace_root);
  return raw_files.map((raw_file) => parse_spec_file(raw_file));
}

function init_phase_counts(): Record<string, Record<handshake_status, number>> {
  const counts: Record<string, Record<handshake_status, number>> = {};
  for (const phase_dir of Object.values(phase_directory_map)) {
    counts[phase_dir] = { draft: 0, agreed: 0, modified: 0 };
  }
  return counts;
}

/**
 * Validates all specification files against schemas, headings, references, code path disjointness,
 * DAG acyclicity, and sequence diagram BCE connectivity.
 */
export function validate_workspace(
  workspace_root: string,
  options: {
    strict?: boolean;
    coverage_gaps?: coverage_gap[];
    lint?: boolean;
    junit_results?: junit_chain_result[];
    junit_summary?: junit_summary;
  } = {},
): validation_report {
  const strict = options.strict === true;
  const artifacts = parse_all_artifacts(workspace_root);
  const schemas = load_bundled_schemas(workspace_root);
  const ajv = create_ajv_instance();

  const validators = new Map<artifact_type, ajv_validate_fn>();
  for (const [type_key, schema_name] of Object.entries(schema_filename_map)) {
    const schema_obj = schemas[schema_name];
    if (schema_obj) {
      validators.set(type_key as artifact_type, ajv.compile(schema_obj));
    }
  }

  const errors: validation_error[] = [];
  const advisories: validation_advisory[] = [];
  const draft_ids: string[] = [];
  const drift_ids: string[] = [];
  const phase_counts = init_phase_counts();
  const artifact_by_id = new Map<string, parsed_artifact>();
  const known_actors = new Set<string>(default_sequence_actors);
  const code_path_owners = new Map<string, string>();

  for (const artifact of artifacts) {
    if (!phase_counts[artifact.phase_dir]) {
      phase_counts[artifact.phase_dir] = { draft: 0, agreed: 0, modified: 0 };
    }
    phase_counts[artifact.phase_dir][artifact.effective_status] += 1;
    if (artifact.effective_status === 'draft') {
      draft_ids.push(artifact.id);
    } else if (artifact.effective_status === 'modified') {
      drift_ids.push(artifact.id);
    }

    if (artifact.parse_error) {
      errors.push({
        file: artifact.relative_path,
        code: 'parse_error',
        message: artifact.parse_error,
      });
      continue;
    }

    const expected_dir = phase_directory_map[artifact.type];
    if (expected_dir && expected_dir !== artifact.phase_dir) {
      errors.push({
        file: artifact.relative_path,
        artifact_id: artifact.id,
        code: 'wrong_phase_directory',
        message: `Artifact type "${artifact.type}" belongs in "${expected_dir}", found in "${artifact.phase_dir}"`,
      });
    }

    const validator = validators.get(artifact.type);
    if (!validator) {
      errors.push({
        file: artifact.relative_path,
        artifact_id: artifact.id,
        code: 'missing_schema',
        message: `No schema loaded for type "${artifact.type}"`,
      });
    } else if (!validator(artifact.frontmatter)) {
      const detail = (validator.errors ?? [])
        .map((err) => `${err.instancePath || '/'} ${err.message || 'invalid'}`.trim())
        .join('; ');
      errors.push({
        file: artifact.relative_path,
        artifact_id: artifact.id,
        code: 'schema_validation_failed',
        message: detail || 'Frontmatter failed JSON schema validation',
      });
    }

    if (artifact_by_id.has(artifact.id)) {
      errors.push({
        file: artifact.relative_path,
        artifact_id: artifact.id,
        code: 'duplicate_id',
        message: `Duplicate artifact ID "${artifact.id}" also defined in ${artifact_by_id.get(artifact.id)!.relative_path}`,
      });
    } else {
      artifact_by_id.set(artifact.id, artifact);
      for (const actor of artifact.frontmatter.operational_actors ?? []) {
        known_actors.add(actor);
      }
      for (const actor of artifact.frontmatter.system_actors ?? []) {
        known_actors.add(actor);
      }
      for (const ext of artifact.frontmatter.external_systems ?? []) {
        known_actors.add(ext);
      }
    }

    const required_headings = required_headings_map[artifact.type] ?? [];
    for (const heading of required_headings) {
      if (!artifact.headings.includes(heading)) {
        errors.push({
          file: artifact.relative_path,
          artifact_id: artifact.id,
          code: 'missing_heading',
          message: `Missing required heading "${heading}"`,
        });
      }
    }

    if (artifact.type === 'physical_component' && Array.isArray(artifact.frontmatter.code_paths)) {
      for (const cp of artifact.frontmatter.code_paths) {
        const existing_owner = code_path_owners.get(cp);
        if (existing_owner && existing_owner !== artifact.id) {
          errors.push({
            file: artifact.relative_path,
            artifact_id: artifact.id,
            code: 'overlapping_code_path',
            message: `code_path "${cp}" overlaps with ${existing_owner}`,
          });
        } else {
          code_path_owners.set(cp, artifact.id);
        }
      }
    }
  }

  // Directory prefix overlap check for physical_component code_paths
  const all_code_paths = [...code_path_owners.entries()];
  for (let i = 0; i < all_code_paths.length; i += 1) {
    for (let j = i + 1; j < all_code_paths.length; j += 1) {
      const [path_a, owner_a] = all_code_paths[i];
      const [path_b, owner_b] = all_code_paths[j];
      if (owner_a === owner_b) continue;
      if (
        (path_a.endsWith('/') && path_b.startsWith(path_a)) ||
        (path_b.endsWith('/') && path_a.startsWith(path_b))
      ) {
        errors.push({
          file: artifact_by_id.get(owner_a)?.relative_path ?? owner_a,
          artifact_id: owner_a,
          code: 'overlapping_code_path',
          message: `code_path "${path_a}" overlaps directory prefix with ${owner_b} ("${path_b}")`,
        });
      }
    }
  }

  // Derive effective BCE roles and lcomp -> pcomp realization map
  const effective_roles_by_id = new Map<string, Set<string>>();
  const pcomps_by_lcomp = new Map<string, string[]>();

  for (const artifact of artifact_by_id.values()) {
    if (artifact.type === 'logical_component' && artifact.frontmatter.component_role) {
      effective_roles_by_id.set(artifact.id, new Set([artifact.frontmatter.component_role]));
    } else if (artifact.type === 'physical_component') {
      const roles = new Set<string>();
      for (const lcomp_id of artifact.frontmatter.realizes ?? []) {
        const lcomp = artifact_by_id.get(lcomp_id);
        if (lcomp?.type === 'logical_component') {
          if (lcomp.frontmatter.component_role) {
            roles.add(lcomp.frontmatter.component_role);
          }
          const list = pcomps_by_lcomp.get(lcomp_id) ?? [];
          list.push(artifact.id);
          pcomps_by_lcomp.set(lcomp_id, list);
        }
      }
      if (roles.size === 0 && artifact.frontmatter.component_role) {
        roles.add(artifact.frontmatter.component_role);
      }
      if (roles.size > 0) {
        effective_roles_by_id.set(artifact.id, roles);
      }
    }
  }

  // Reference integrity, sequence diagram checks, and architectural advisories
  const ref_fields: (
    | 'realizes'
    | 'exchanges_with'
    | 'hosts'
    | 'depends_on'
    | 'logical_components'
    | 'physical_components'
  )[] = [
    'realizes',
    'exchanges_with',
    'hosts',
    'depends_on',
    'logical_components',
    'physical_components',
  ];

  const logical_edge_pairs_undirected = new Set<string>();
  let has_any_logical_block = false;

  for (const artifact of artifacts) {
    if (artifact.parse_error) continue;
    for (const field of ref_fields) {
      const targets = artifact.frontmatter[field];
      if (!Array.isArray(targets)) continue;
      for (const target_id of targets) {
        if (!artifact_by_id.has(target_id)) {
          errors.push({
            file: artifact.relative_path,
            artifact_id: artifact.id,
            code: 'broken_reference',
            message: `Field "${field}" references unknown artifact "${target_id}"`,
          });
        }
      }
    }

    if (artifact.type === 'functional_chain') {
      const parsed_blocks = check_sequence_diagrams(
        artifact,
        effective_roles_by_id,
        known_actors,
        errors,
      );

      for (const block of parsed_blocks) {
        if (block.level === 'logical') {
          has_any_logical_block = true;
        }
        for (const edge of block.request_edges) {
          if (edge.src === edge.dst) continue;
          const msg_token = edge.msg.trim().split(/[\s(]/)[0];
          const dst_art = artifact_by_id.get(edge.dst);
          if (dst_art?.type === 'logical_component') {
            if (!(dst_art.frontmatter.logical_functions ?? []).includes(msg_token)) {
              advisories.push({
                file: artifact.relative_path,
                artifact_id: artifact.id,
                code: 'unknown_sequence_message',
                message: `Logical request "${msg_token}" not listed in ${dst_art.id}.logical_functions`,
              });
            }
          } else if (dst_art?.type === 'physical_component') {
            if (!(dst_art.frontmatter.interfaces ?? []).includes(msg_token)) {
              advisories.push({
                file: artifact.relative_path,
                artifact_id: artifact.id,
                code: 'unknown_sequence_message',
                message: `Physical request "${msg_token}" not listed in ${dst_art.id}.interfaces`,
              });
            }
          }

          if (
            block.level === 'logical' &&
            edge.src.startsWith('lcomp_') &&
            edge.dst.startsWith('lcomp_')
          ) {
            logical_edge_pairs_undirected.add([edge.src, edge.dst].sort().join('|'));
            const src_ex = artifact_by_id.get(edge.src)?.frontmatter.exchanges_with ?? [];
            const dst_ex = artifact_by_id.get(edge.dst)?.frontmatter.exchanges_with ?? [];
            if (!src_ex.includes(edge.dst) && !dst_ex.includes(edge.src)) {
              advisories.push({
                file: artifact.relative_path,
                artifact_id: artifact.id,
                code: 'undeclared_logical_exchange',
                message: `Logical interaction ${edge.src} -> ${edge.dst} has no declared exchanges_with link`,
              });
            }
          }
        }
      }

      const logical_components = artifact.frontmatter.logical_components ?? [];
      const physical_components = artifact.frontmatter.physical_components ?? [];
      if (physical_components.length > 0) {
        const pcomp_set = new Set(physical_components);
        for (const lcomp_id of logical_components) {
          const realized = physical_components.some((pid) =>
            (artifact_by_id.get(pid)?.frontmatter.realizes ?? []).includes(lcomp_id),
          );
          if (!realized) {
            advisories.push({
              file: artifact.relative_path,
              artifact_id: artifact.id,
              code: 'unrealized_logical_component',
              message: `Logical component "${lcomp_id}" is not realized by any listed physical_component`,
            });
          }
        }

        const physical_blocks = parsed_blocks.filter((b) => b.level === 'physical');
        if (physical_blocks.length > 0) {
          const phys_pcomps = new Set<string>();
          for (const block of physical_blocks) {
            for (const pid of block.participants) {
              if (pid.startsWith('pcomp_')) phys_pcomps.add(pid);
            }
          }
          for (const pid of phys_pcomps) {
            if (!pcomp_set.has(pid)) {
              advisories.push({
                file: artifact.relative_path,
                artifact_id: artifact.id,
                code: 'unlisted_physical_component',
                message: `Physical diagram participant "${pid}" is missing from physical_components`,
              });
            }
          }
          for (const pid of physical_components) {
            const pcomp_art = artifact_by_id.get(pid);
            if (pcomp_art && pcomp_art.frontmatter.pcomp_type !== 'node' && !phys_pcomps.has(pid)) {
              advisories.push({
                file: artifact.relative_path,
                artifact_id: artifact.id,
                code: 'unused_physical_component',
                message: `Listed physical_component "${pid}" does not appear in physical sequence diagram`,
              });
            }
          }
        }
      }

      const logical_blocks = parsed_blocks.filter((b) => b.level === 'logical');
      const physical_blocks = parsed_blocks.filter((b) => b.level === 'physical');
      if (logical_blocks.length > 0 && physical_blocks.length > 0) {
        const physical_edge_pairs = new Set<string>();
        for (const block of physical_blocks) {
          for (const edge of block.request_edges) {
            physical_edge_pairs.add(`${edge.src}->${edge.dst}`);
          }
        }
        for (const block of logical_blocks) {
          for (const edge of block.request_edges) {
            if (
              !edge.src.startsWith('lcomp_') ||
              !edge.dst.startsWith('lcomp_') ||
              edge.src === edge.dst
            ) {
              continue;
            }
            const src_pcomps = (pcomps_by_lcomp.get(edge.src) ?? []).filter(
              (pid) => physical_components.length === 0 || physical_components.includes(pid),
            );
            const dst_pcomps = (pcomps_by_lcomp.get(edge.dst) ?? []).filter(
              (pid) => physical_components.length === 0 || physical_components.includes(pid),
            );
            const same_module = src_pcomps.some((p) => dst_pcomps.includes(p));
            const mapped_physical = src_pcomps.some((ps) =>
              dst_pcomps.some((pd) => physical_edge_pairs.has(`${ps}->${pd}`)),
            );
            if (!same_module && !mapped_physical) {
              advisories.push({
                file: artifact.relative_path,
                artifact_id: artifact.id,
                code: 'unmapped_logical_edge',
                message: `Logical request ${edge.src} -> ${edge.dst} has no corresponding physical edge between mapped modules`,
              });
            }
          }
        }
      }
    }
  }

  // Logical component exchanges_with symmetry and unused exchange advisories
  const seen_unused_exchange_pairs = new Set<string>();
  for (const artifact of artifacts) {
    if (artifact.parse_error || artifact.type !== 'logical_component') continue;
    for (const peer_id of artifact.frontmatter.exchanges_with ?? []) {
      const peer = artifact_by_id.get(peer_id);
      if (!peer || peer.type !== 'logical_component') continue;
      if (!(peer.frontmatter.exchanges_with ?? []).includes(artifact.id)) {
        advisories.push({
          file: artifact.relative_path,
          artifact_id: artifact.id,
          code: 'asymmetric_exchanges_with',
          message: `${artifact.id}.exchanges_with lists ${peer_id}, but ${peer_id}.exchanges_with does not list ${artifact.id}`,
        });
      }
      if (has_any_logical_block) {
        const pair_key = [artifact.id, peer_id].sort().join('|');
        if (
          !seen_unused_exchange_pairs.has(pair_key) &&
          !logical_edge_pairs_undirected.has(pair_key)
        ) {
          seen_unused_exchange_pairs.add(pair_key);
          advisories.push({
            file: artifact.relative_path,
            artifact_id: artifact.id,
            code: 'unused_logical_exchange',
            message: `Declared exchange pair ${artifact.id} <-> ${peer_id} has no logical sequence interaction`,
          });
        }
      }
    }
  }

  // Acyclic depends_on check for physical components
  const visited = new Set<string>();
  const active_stack = new Set<string>();
  const detect_cycle = (node_id: string): string | null => {
    visited.add(node_id);
    active_stack.add(node_id);
    const deps = artifact_by_id.get(node_id)?.frontmatter.depends_on ?? [];
    for (const dep_id of deps) {
      if (!artifact_by_id.has(dep_id)) continue;
      if (!visited.has(dep_id)) {
        const cycle = detect_cycle(dep_id);
        if (cycle) return `${node_id} -> ${cycle}`;
      } else if (active_stack.has(dep_id)) {
        return `${node_id} -> ${dep_id}`;
      }
    }
    active_stack.delete(node_id);
    return null;
  };

  for (const artifact of artifacts) {
    if (artifact.type === 'physical_component' && !visited.has(artifact.id)) {
      const cycle = detect_cycle(artifact.id);
      if (cycle) {
        errors.push({
          file: artifact.relative_path,
          artifact_id: artifact.id,
          code: 'dependency_cycle',
          message: `Cyclic depends_on detected: ${cycle}`,
        });
      }
    }
  }

  // Optional .specloom/progress.yaml validation and non-blocking file-presence advisories
  const progress_file = load_progress_file(workspace_root);
  if (progress_file.exists) {
    if (progress_file.parse_error) {
      errors.push({
        file: progress_file.file,
        code: 'invalid_progress_file',
        message: `Failed to parse .specloom/progress.yaml: ${progress_file.parse_error}`,
      });
    } else {
      const progress_schema =
        schemas['progress.schema.json'] ?? load_bundled_schemas()['progress.schema.json'];
      if (progress_schema) {
        const progress_validator = ajv.compile(progress_schema);
        if (!progress_validator(progress_file.raw_data)) {
          const detail = (progress_validator.errors ?? [])
            .map((err) => `${err.instancePath || '/'} ${err.message || 'invalid'}`.trim())
            .join('; ');
          errors.push({
            file: progress_file.file,
            code: 'invalid_progress_file',
            message: detail || 'progress.yaml failed JSON schema validation',
          });
        }
      }
      if (
        progress_file.raw_data &&
        typeof progress_file.raw_data === 'object' &&
        !Array.isArray(progress_file.raw_data)
      ) {
        for (const entry_id of Object.keys(progress_file.raw_data as Record<string, unknown>)) {
          const art = artifact_by_id.get(entry_id);
          const is_valid_target =
            art && (art.type === 'physical_component' || art.type === 'functional_chain');
          if (!is_valid_target) {
            errors.push({
              file: progress_file.file,
              artifact_id: entry_id,
              code: 'broken_progress_reference',
              message: `Progress entry "${entry_id}" does not reference an existing physical_component or functional_chain`,
            });
            continue;
          }
          const entry = progress_file.entries[entry_id];
          if (!entry) continue;
          if (art.type === 'physical_component' && entry.state === 'implemented') {
            const missing_cp = (art.frontmatter.code_paths ?? []).filter(
              (cp) => !path_exists(workspace_root, cp),
            );
            if (missing_cp.length > 0) {
              advisories.push({
                file: progress_file.file,
                artifact_id: entry_id,
                code: 'progress_missing_files',
                message: `${entry_id} is marked "${entry.state}" but code_paths are missing on disk: ${missing_cp.join(', ')}`,
              });
            }
          } else if (art.type === 'functional_chain' && entry.state === 'verified') {
            const missing_tp = (art.frontmatter.test_paths ?? []).filter(
              (tp) => !path_exists(workspace_root, tp),
            );
            if (missing_tp.length > 0) {
              advisories.push({
                file: progress_file.file,
                artifact_id: entry_id,
                code: 'progress_missing_files',
                message: `${entry_id} is marked "verified" but test_paths are missing on disk: ${missing_tp.join(', ')}`,
              });
            }
          }
        }
      }
    }
  }

  let junit_failure_count = 0;
  if (options.junit_results) {
    const junit_by_id = new Map(options.junit_results.map((r) => [r.fchain_id, r]));
    for (const artifact of artifacts) {
      if (artifact.parse_error || artifact.type !== 'functional_chain') continue;
      const res = junit_by_id.get(artifact.id);
      if (res && res.status === 'failed') {
        junit_failure_count += 1;
        advisories.push({
          file: artifact.relative_path,
          artifact_id: artifact.id,
          code: 'junit_failed',
          message: `JUnit evidence failed for ${artifact.id}: ${res.failed} failed, ${res.passed}/${res.total} passed`,
        });
      } else if (!res || res.total === 0 || res.status === 'not_run' || (res.status === 'skipped' && res.passed === 0)) {
        junit_failure_count += 1;
        advisories.push({
          file: artifact.relative_path,
          artifact_id: artifact.id,
          code: 'junit_not_run',
          message: `JUnit evidence missing or skipped for ${artifact.id}: 0 passing executed test cases`,
        });
      }
    }
  }

  const lint_warnings = options.lint === true ? lint_workspace(workspace_root, artifacts) : [];
  const coverage_gaps = options.coverage_gaps ?? [];
  const ok =
    errors.length === 0 &&
    (!strict ||
      (coverage_gaps.length === 0 &&
        drift_ids.length === 0 &&
        draft_ids.length === 0 &&
        junit_failure_count === 0));

  return {
    ok,
    strict,
    artifact_count: artifacts.length,
    errors,
    advisories,
    lint_warnings,
    coverage_gaps,
    draft_ids,
    drift_ids,
    phase_counts,
    ...(options.junit_summary ? { junit_summary: options.junit_summary } : {}),
    ...(options.junit_results ? { junit_results: options.junit_results } : {}),
  };
}

export const valid_phase_help_text =
  'oc, sc, lcomp, pcomp, fchain | operational_capability, system_capability, logical_component, physical_component, functional_chain | 01_operational_capabilities..05_functional_chains';

/**
 * Resolves a `--phase` filter string against exact aliases, artifact types, or phase directories.
 */
export function resolve_phase_filter(phase: string): artifact_type {
  if (Object.hasOwn(phase_alias_map, phase)) {
    return phase_alias_map[phase];
  }
  if (Object.hasOwn(phase_directory_map, phase)) {
    return phase as artifact_type;
  }
  for (const [type_key, dir_name] of Object.entries(phase_directory_map)) {
    if (dir_name === phase) {
      return type_key as artifact_type;
    }
  }
  throw new Error(`Invalid --phase "${phase}". Valid values: ${valid_phase_help_text}`);
}

/**
 * Transitions matching `draft` or `modified` artifacts to `agreed` with their canonical SHA-256 hash.
 */
export function handshake_artifacts(
  workspace_root: string,
  options: { id?: string; phase?: string; all?: boolean; dry_run?: boolean } = {},
): handshake_result {
  if (!options.id && !options.phase && !options.all) {
    throw new Error('Specify --id <artifact_id>, --phase <phase_name>, or --all to record a handshake');
  }

  const target_phase_type = options.phase ? resolve_phase_filter(options.phase) : null;
  const dry_run = options.dry_run === true;
  const artifacts = parse_all_artifacts(workspace_root);
  const updated_ids: string[] = [];
  const skipped_ids: string[] = [];
  const updated_records: handshake_result['artifacts'] = [];

  for (const artifact of artifacts) {
    if (artifact.parse_error) {
      continue;
    }
    const matches_id = options.id ? artifact.id === options.id : false;
    const matches_phase = target_phase_type ? artifact.type === target_phase_type : false;
    const matches = options.all === true || matches_id || matches_phase;

    if (!matches) {
      continue;
    }

    if (artifact.effective_status === 'agreed') {
      skipped_ids.push(artifact.id);
      continue;
    }

    if (!dry_run) {
      const updated_content = apply_handshake_to_markdown(
        artifact.raw_content,
        artifact.computed_hash,
      );
      write_spec_file(artifact.file_path, updated_content);
    }
    updated_ids.push(artifact.id);
    updated_records.push({
      id: artifact.id,
      file: artifact.relative_path,
      status: 'agreed',
      agreed_hash: artifact.computed_hash,
    });
  }

  return {
    dry_run,
    updated_ids,
    skipped_ids,
    artifacts: updated_records,
  };
}
