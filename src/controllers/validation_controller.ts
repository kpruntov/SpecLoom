import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020Module from 'ajv/dist/2020.js';
import { apply_handshake_to_markdown } from '../domain/hasher.js';
import { parse_spec_file } from '../domain/parser.js';
import {
  type artifact_type,
  type coverage_gap,
  type handshake_result,
  type handshake_status,
  type init_result,
  type parsed_artifact,
  phase_directory_map,
  required_headings_map,
  schema_filename_map,
  type upgrade_result,
  type validation_error,
  type validation_report,
} from '../domain/types.js';
import {
  load_bundled_schemas,
  load_bundled_skills,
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

function check_sequence_diagrams(
  artifact: parsed_artifact,
  role_by_id: Map<string, string>,
  known_actors: Set<string>,
  errors: validation_error[],
): void {
  const mermaid_match = artifact.body.match(/```mermaid\nsequenceDiagram\n([\s\S]*?)```/);
  if (!mermaid_match) {
    return;
  }

  const participant_roles = new Map<string, string>();
  const lines = mermaid_match[1]
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('%%'));

  let edge_count = 0;

  for (const line of lines) {
    const participant_match = line.match(/^participant\s+([a-z0-9_]+)(?:\s+as\s+[a-z0-9_]+)?$/);
    if (participant_match) {
      const pid = participant_match[1];
      if (known_actors.has(pid)) {
        participant_roles.set(pid, 'actor');
      } else if (role_by_id.has(pid)) {
        participant_roles.set(pid, role_by_id.get(pid)!);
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

    const edge_match = line.match(/^([a-z0-9_]+)\s*(?:->>|-->>)\s*([a-z0-9_]+)\s*:\s*(.+)$/);
    if (edge_match) {
      edge_count += 1;
      const src = edge_match[1];
      const dst = edge_match[2];
      const src_role = participant_roles.get(src);
      const dst_role = participant_roles.get(dst);
      if (!src_role || !dst_role) {
        errors.push({
          file: artifact.relative_path,
          artifact_id: artifact.id,
          code: 'undeclared_sequence_participant',
          message: `Undeclared participant in sequence edge: "${line}"`,
        });
      } else if (!is_allowed_bce_edge(src_role, dst_role)) {
        errors.push({
          file: artifact.relative_path,
          artifact_id: artifact.id,
          code: 'bce_connectivity_violation',
          message: `Illegal sequence interaction (${src_role} -> ${dst_role}): "${line}"`,
        });
      }
    }
  }

  const stage = artifact.frontmatter.refinement_stage ?? 'logical_draft';
  if ((stage === 'physical_refined' || stage === 'verified') && edge_count === 0) {
    errors.push({
      file: artifact.relative_path,
      artifact_id: artifact.id,
      code: 'empty_sequence_diagram',
      message: `Sequence diagram for ${stage} chain must contain at least one interaction edge`,
    });
  }
}

/**
 * Initializes `.specloom/` phase folders, bundled schemas, and portable skills idempotently.
 */
export function init_workspace(workspace_root: string): init_result {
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
    const target_path = join(workspace_root, 'skills', skill_rel);
    if (existsSync(target_path)) {
      skipped_files.push(`skills/${skill_rel}`);
    } else {
      write_spec_file(target_path, skill_content);
      copied_files.push(`skills/${skill_rel}`);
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
 * Refreshes bundled schemas and portable skills in a workspace without touching `.specloom/` specs.
 */
export function upgrade_workspace(workspace_root: string): upgrade_result {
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
    write_spec_file(join(workspace_root, 'skills', skill_rel), skill_content);
    updated_files.push(`skills/${skill_rel}`);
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
  options: { strict?: boolean; coverage_gaps?: coverage_gap[] } = {},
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
  const draft_ids: string[] = [];
  const drift_ids: string[] = [];
  const phase_counts = init_phase_counts();
  const artifact_by_id = new Map<string, parsed_artifact>();
  const role_by_id = new Map<string, string>();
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
      if (artifact.frontmatter.component_role) {
        role_by_id.set(artifact.id, artifact.frontmatter.component_role);
      }
      for (const actor of artifact.frontmatter.operational_actors ?? []) {
        known_actors.add(actor);
      }
      for (const actor of artifact.frontmatter.system_actors ?? []) {
        known_actors.add(actor);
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

  // Reference integrity & sequence diagram checks
  const ref_fields: (keyof parsed_artifact['frontmatter'])[] = [
    'realizes',
    'exchanges_with',
    'hosts',
    'depends_on',
    'logical_components',
    'physical_components',
  ];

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
      check_sequence_diagrams(artifact, role_by_id, known_actors, errors);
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

  const coverage_gaps = options.coverage_gaps ?? [];
  const ok =
    errors.length === 0 &&
    (!strict || (coverage_gaps.length === 0 && drift_ids.length === 0 && draft_ids.length === 0));

  return {
    ok,
    strict,
    artifact_count: artifacts.length,
    errors,
    coverage_gaps,
    draft_ids,
    drift_ids,
    phase_counts,
  };
}

/**
 * Transitions matching `draft` or `modified` artifacts to `agreed` with their canonical SHA-256 hash.
 */
export function handshake_artifacts(
  workspace_root: string,
  options: { id?: string; phase?: string; all?: boolean } = {},
): handshake_result {
  if (!options.id && !options.phase && !options.all) {
    throw new Error('Specify --id <artifact_id>, --phase <phase_name>, or --all to record a handshake');
  }

  const artifacts = parse_all_artifacts(workspace_root);
  const updated_ids: string[] = [];
  const skipped_ids: string[] = [];
  const updated_records: handshake_result['artifacts'] = [];

  for (const artifact of artifacts) {
    if (artifact.parse_error) {
      continue;
    }
    const matches_id = options.id ? artifact.id === options.id : false;
    const matches_phase = options.phase
      ? artifact.phase_dir === options.phase ||
        artifact.type === options.phase ||
        artifact.phase_dir.includes(options.phase)
      : false;
    const matches = options.all === true || matches_id || matches_phase;

    if (!matches) {
      continue;
    }

    if (artifact.effective_status === 'agreed') {
      skipped_ids.push(artifact.id);
      continue;
    }

    const updated_content = apply_handshake_to_markdown(
      artifact.raw_content,
      artifact.computed_hash,
    );
    write_spec_file(artifact.file_path, updated_content);
    updated_ids.push(artifact.id);
    updated_records.push({
      id: artifact.id,
      file: artifact.relative_path,
      status: 'agreed',
      agreed_hash: artifact.computed_hash,
    });
  }

  return {
    updated_ids,
    skipped_ids,
    artifacts: updated_records,
  };
}
