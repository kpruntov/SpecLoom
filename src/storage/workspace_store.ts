import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { phase_directory_map, type raw_spec_file } from '../domain/types.js';

const skipped_walk_dirs = new Set([
  '.git',
  '.agents',
  '.claude',
  '.cursor',
  'node_modules',
  'dist',
  'vendor',
  '.specloom',
  'specloom_v1',
]);

const scannable_code_extensions = new Set([
  '.ts',
  '.js',
  '.mts',
  '.mjs',
  '.tsx',
  '.jsx',
  '.py',
  '.go',
  '.rs',
  '.java',
  '.cs',
]);

function to_posix_path(input_path: string): string {
  return input_path.split('\\').join('/');
}

/**
 * Resolves the SpecLoom package root containing bundled schemas and skills.
 */
export function resolve_package_root(): string {
  let current_dir = dirname(fileURLToPath(import.meta.url));
  for (let depth = 0; depth < 6; depth += 1) {
    if (existsSync(join(current_dir, 'schemas')) && existsSync(join(current_dir, 'skills'))) {
      return current_dir;
    }
    const parent_dir = dirname(current_dir);
    if (parent_dir === current_dir) {
      break;
    }
    current_dir = parent_dir;
  }
  throw new Error('Could not locate SpecLoom package root with schemas/ and skills/');
}

/**
 * Reads all Markdown specification files across the five Arcadia phase folders.
 */
export function read_spec_files(workspace_root: string): raw_spec_file[] {
  const specloom_dir = join(workspace_root, '.specloom');
  if (!existsSync(specloom_dir)) {
    return [];
  }

  const results: raw_spec_file[] = [];
  const phase_dirs = Object.values(phase_directory_map).sort();

  for (const phase_dir of phase_dirs) {
    const abs_phase_dir = join(specloom_dir, phase_dir);
    if (!existsSync(abs_phase_dir)) {
      continue;
    }
    const entries = readdirSync(abs_phase_dir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
      .map((entry) => entry.name)
      .sort();

    for (const file_name of entries) {
      const file_path = join(abs_phase_dir, file_name);
      results.push({
        file_path,
        relative_path: to_posix_path(relative(workspace_root, file_path)),
        phase_dir,
        content: readFileSync(file_path, 'utf8'),
      });
    }
  }

  return results;
}

/**
 * Writes UTF-8 content to a specification or output file, creating parent directories.
 */
export function write_spec_file(file_path: string, content: string): void {
  mkdirSync(dirname(file_path), { recursive: true });
  writeFileSync(file_path, content, 'utf8');
}

/**
 * Loads JSON schemas, preferring workspace-local schemas/ and falling back to package schemas/.
 */
export function load_bundled_schemas(workspace_root?: string): Record<string, Record<string, unknown>> {
  const package_root = resolve_package_root();
  const package_schemas_dir = join(package_root, 'schemas');
  const workspace_schemas_dir = workspace_root ? join(workspace_root, 'schemas') : '';

  const schema_dir =
    workspace_schemas_dir && existsSync(workspace_schemas_dir)
      ? workspace_schemas_dir
      : package_schemas_dir;

  const schemas: Record<string, Record<string, unknown>> = {};
  const file_names = readdirSync(schema_dir)
    .filter((name) => name.endsWith('.schema.json'))
    .sort();

  for (const file_name of file_names) {
    const parsed = JSON.parse(readFileSync(join(schema_dir, file_name), 'utf8')) as Record<
      string,
      unknown
    >;
    schemas[file_name] = parsed;
  }

  return schemas;
}

/**
 * Loads all bundled portable skills from the package root.
 */
export function load_bundled_skills(): Record<string, string> {
  const package_root = resolve_package_root();
  const skills_dir = join(package_root, 'skills');
  const skills: Record<string, string> = {};

  if (!existsSync(skills_dir)) {
    return skills;
  }

  const dirs = readdirSync(skills_dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const dir_name of dirs) {
    const skill_path = join(skills_dir, dir_name, 'SKILL.md');
    if (existsSync(skill_path)) {
      skills[`${dir_name}/SKILL.md`] = readFileSync(skill_path, 'utf8');
    }
  }

  return skills;
}

function collect_files_recursive(
  abs_target: string,
  workspace_root: string,
  collected: Set<string>,
): void {
  if (!existsSync(abs_target)) {
    return;
  }
  const entries = readdirSync(abs_target, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (skipped_walk_dirs.has(entry.name)) {
        continue;
      }
      collect_files_recursive(join(abs_target, entry.name), workspace_root, collected);
    } else if (entry.isFile()) {
      collected.add(to_posix_path(relative(workspace_root, join(abs_target, entry.name))));
    }
  }
}

/**
 * Scans repository paths (or targeted subdirectories/files) returning sorted relative POSIX paths.
 */
export function scan_repo_paths(workspace_root: string, target_paths?: string[]): string[] {
  const collected = new Set<string>();
  const resolved_root = resolve(workspace_root);

  if (!target_paths || target_paths.length === 0) {
    collect_files_recursive(resolved_root, resolved_root, collected);
  } else {
    for (const raw_target of target_paths) {
      const abs_target = resolve(resolved_root, raw_target);
      if (!existsSync(abs_target)) {
        continue;
      }
      const rel = to_posix_path(relative(resolved_root, abs_target));
      if (rel.startsWith('..')) {
        continue;
      }
      try {
        const entries = readdirSync(abs_target);
        if (Array.isArray(entries)) {
          collect_files_recursive(abs_target, resolved_root, collected);
        }
      } catch {
        collected.add(rel);
      }
    }
  }

  return [...collected].sort();
}

/**
 * Scans repository source and test files for optional `@spec <id>` mentions.
 */
export function scan_optional_spec_mentions(workspace_root: string): Record<string, string[]> {
  const repo_files = scan_repo_paths(workspace_root);
  const mentions_by_id: Record<string, string[]> = {};
  const mention_regex = /@spec\s+((?:oc|sc|lcomp|pcomp|fchain)_[0-9]{3})\b/g;

  for (const rel_path of repo_files) {
    const dot_index = rel_path.lastIndexOf('.');
    const ext = dot_index >= 0 ? rel_path.slice(dot_index).toLowerCase() : '';
    if (!scannable_code_extensions.has(ext)) {
      continue;
    }
    let content = '';
    try {
      content = readFileSync(join(workspace_root, rel_path), 'utf8');
    } catch {
      continue;
    }

    mention_regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = mention_regex.exec(content)) !== null) {
      const target_id = match[1];
      if (!target_id) {
        continue;
      }
      if (!mentions_by_id[target_id]) {
        mentions_by_id[target_id] = [];
      }
      if (!mentions_by_id[target_id].includes(rel_path)) {
        mentions_by_id[target_id].push(rel_path);
      }
    }
  }

  for (const key of Object.keys(mentions_by_id)) {
    mentions_by_id[key].sort();
  }

  return mentions_by_id;
}

/**
 * Checks whether a relative path exists inside the workspace root.
 */
export function path_exists(workspace_root: string, rel_path: string): boolean {
  return existsSync(resolve(workspace_root, rel_path));
}
