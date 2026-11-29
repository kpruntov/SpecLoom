import { createHash } from 'node:crypto';

const frontmatter_split_regex = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;

/**
 * Computes the canonical SHA-256 hash of a Markdown+YAML specification file,
 * excluding mutable `status` and `agreed_hash` lines so handshakes stay deterministic.
 */
export function compute_canonical_hash(raw_content: string): string {
  const normalized = raw_content.replace(/\r\n/g, '\n');
  const match = normalized.match(frontmatter_split_regex);
  if (!match) {
    return createHash('sha256').update(normalized.trim(), 'utf8').digest('hex');
  }

  const frontmatter_lines = match[1].split('\n');
  const filtered_frontmatter = frontmatter_lines
    .filter((line) => !line.startsWith('status:') && !line.startsWith('agreed_hash:'))
    .join('\n')
    .trim();
  const body = match[2].trim();
  const canonical = `${filtered_frontmatter}\n---\n${body}`;

  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

/**
 * Updates `status: agreed` and `agreed_hash: <hash>` in YAML frontmatter without altering body content.
 */
export function apply_handshake_to_markdown(raw_content: string, new_hash: string): string {
  const normalized = raw_content.replace(/\r\n/g, '\n');
  const match = normalized.match(frontmatter_split_regex);
  if (!match) {
    throw new Error('Cannot apply handshake: missing YAML frontmatter');
  }

  const frontmatter_lines = match[1].split('\n');
  let saw_status = false;
  let saw_hash = false;

  const updated_lines = frontmatter_lines.map((line) => {
    if (line.startsWith('status:')) {
      saw_status = true;
      return 'status: agreed';
    }
    if (line.startsWith('agreed_hash:')) {
      saw_hash = true;
      return `agreed_hash: ${new_hash}`;
    }
    return line;
  });

  if (!saw_status) {
    updated_lines.push('status: agreed');
  }
  if (!saw_hash) {
    updated_lines.push(`agreed_hash: ${new_hash}`);
  }

  return `---\n${updated_lines.join('\n')}\n---\n${match[2]}`;
}
