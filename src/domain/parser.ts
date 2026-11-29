import { parse as parse_yaml } from 'yaml';
import { compute_canonical_hash } from './hasher.js';
import {
  type artifact_frontmatter,
  type artifact_type,
  type checklist_item,
  type handshake_status,
  type parsed_artifact,
  type raw_spec_file,
} from './types.js';

const frontmatter_split_regex = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;

function infer_type_from_dir(phase_dir: string): artifact_type {
  if (phase_dir === '01_operational_capabilities') return 'operational_capability';
  if (phase_dir === '02_system_capabilities') return 'system_capability';
  if (phase_dir === '03_logical_architecture') return 'logical_component';
  if (phase_dir === '04_physical_architecture') return 'physical_component';
  return 'functional_chain';
}

function extract_sections_and_checklists(body: string): {
  headings: string[];
  sections: Record<string, string>;
  checklists: Record<string, checklist_item[]>;
} {
  const headings: string[] = [];
  const sections: Record<string, string> = {};
  const checklists: Record<string, checklist_item[]> = {};
  const lines = body.split('\n');

  let current_heading: string | null = null;
  let current_lines: string[] = [];
  let in_code_fence = false;

  const flush_section = () => {
    if (!current_heading) {
      return;
    }
    const text = current_lines.join('\n').trim();
    sections[current_heading] = text;
    const items: checklist_item[] = [];
    for (const line of current_lines) {
      const check_match = line.trim().match(/^- \[([ xX])\]\s+(.+)$/);
      if (check_match) {
        items.push({
          checked: check_match[1].toLowerCase() === 'x',
          text: check_match[2].trim(),
        });
      }
    }
    if (items.length > 0) {
      checklists[current_heading] = items;
    }
  };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      in_code_fence = !in_code_fence;
    }
    if (!in_code_fence && line.startsWith('## ')) {
      flush_section();
      current_heading = line.trim();
      headings.push(current_heading);
      current_lines = [];
    } else if (current_heading) {
      current_lines.push(line);
    }
  }
  flush_section();

  return { headings, sections, checklists };
}

/**
 * Parses a raw Markdown+YAML specification file into a structured `parsed_artifact`.
 */
export function parse_spec_file(raw_file: raw_spec_file): parsed_artifact {
  const normalized = raw_file.content.replace(/\r\n/g, '\n');
  const match = normalized.match(frontmatter_split_regex);
  const fallback_type = infer_type_from_dir(raw_file.phase_dir);

  if (!match) {
    return {
      id: raw_file.relative_path,
      type: fallback_type,
      title: raw_file.relative_path,
      file_path: raw_file.file_path,
      relative_path: raw_file.relative_path,
      phase_dir: raw_file.phase_dir,
      raw_content: raw_file.content,
      frontmatter_raw: '',
      body: normalized,
      frontmatter: {
        id: '',
        type: fallback_type,
        title: '',
        status: 'draft',
      },
      headings: [],
      sections: {},
      checklists: {},
      computed_hash: compute_canonical_hash(raw_file.content),
      effective_status: 'draft',
      parse_error: 'Missing YAML frontmatter delimiters (---)',
    };
  }

  const frontmatter_raw = match[1];
  const body = match[2];
  let parsed_yaml: Record<string, unknown> = {};

  try {
    const raw_obj = parse_yaml(frontmatter_raw);
    if (!raw_obj || typeof raw_obj !== 'object' || Array.isArray(raw_obj)) {
      throw new Error('YAML frontmatter must be a key-value mapping');
    }
    parsed_yaml = raw_obj as Record<string, unknown>;
  } catch (error) {
    return {
      id: raw_file.relative_path,
      type: fallback_type,
      title: raw_file.relative_path,
      file_path: raw_file.file_path,
      relative_path: raw_file.relative_path,
      phase_dir: raw_file.phase_dir,
      raw_content: raw_file.content,
      frontmatter_raw,
      body,
      frontmatter: {
        id: '',
        type: fallback_type,
        title: '',
        status: 'draft',
      },
      headings: [],
      sections: {},
      checklists: {},
      computed_hash: compute_canonical_hash(raw_file.content),
      effective_status: 'draft',
      parse_error: error instanceof Error ? error.message : 'Invalid YAML frontmatter',
    };
  }

  const frontmatter = parsed_yaml as unknown as artifact_frontmatter;
  const computed_hash = compute_canonical_hash(raw_file.content);
  const raw_status: handshake_status = frontmatter.status ?? 'draft';
  const agreed_hash = frontmatter.agreed_hash ?? null;

  let effective_status: handshake_status = raw_status;
  if (raw_status === 'agreed' && (!agreed_hash || agreed_hash !== computed_hash)) {
    effective_status = 'modified';
  }

  const { headings, sections, checklists } = extract_sections_and_checklists(body);

  return {
    id: typeof frontmatter.id === 'string' && frontmatter.id ? frontmatter.id : raw_file.relative_path,
    type: frontmatter.type ?? fallback_type,
    title: typeof frontmatter.title === 'string' ? frontmatter.title : '',
    file_path: raw_file.file_path,
    relative_path: raw_file.relative_path,
    phase_dir: raw_file.phase_dir,
    raw_content: raw_file.content,
    frontmatter_raw,
    body,
    frontmatter,
    headings,
    sections,
    checklists,
    computed_hash,
    effective_status,
  };
}
