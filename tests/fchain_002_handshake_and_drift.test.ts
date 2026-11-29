import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  handshake_artifacts,
  init_workspace,
  validate_workspace,
} from '../src/controllers/validation_controller.js';
import { compute_canonical_hash } from '../src/domain/hasher.js';

const temp_dirs: string[] = [];

function make_temp_dir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'specloom_fc002_'));
  temp_dirs.push(dir);
  return dir;
}

afterEach(() => {
  while (temp_dirs.length > 0) {
    rmSync(temp_dirs.pop()!, { recursive: true, force: true });
  }
});

describe('fchain_002: Record human handshake and detect baseline drift', () => {
  it('computes identical canonical hashes regardless of line endings or status fields', () => {
    const base_lf = `---
id: oc_001
type: operational_capability
title: Canonical Hash Test
status: draft
agreed_hash: null
operational_actors:
  - developer
operational_activities:
  - test_hashing
---

## Mission & Context
Test context.
`;
    const base_crlf = base_lf
      .replace('status: draft', 'status: agreed')
      .replace('agreed_hash: null', 'agreed_hash: abc123')
      .replace(/\n/g, '\r\n');

    expect(compute_canonical_hash(base_lf)).toBe(compute_canonical_hash(base_crlf));
  });

  it('handshakes draft artifacts, detects post-handshake drift, and re-handshakes cleanly', () => {
    const root = make_temp_dir();
    init_workspace(root);

    const oc_1_path = join(root, '.specloom/01_operational_capabilities/oc_001_one.md');
    const oc_2_path = join(root, '.specloom/01_operational_capabilities/oc_002_two.md');

    const make_oc = (id: string, title: string) => `---
id: ${id}
type: operational_capability
title: ${title}
status: draft
agreed_hash: null
operational_actors:
  - developer
operational_activities:
  - verify_drift
---

## Mission & Context
Initial mission for ${id}.

## Operational Outcome
Initial outcome for ${id}.

## Operational Scenarios
1. Developer runs handshake.

## Mission Acceptance Checks
- [ ] Check A.
- [ ] Check B.
- [ ] Check C.

## Operational Constraints & Risks
Initial constraints.
`;

    writeFileSync(oc_1_path, make_oc('oc_001', 'First Capability'), 'utf8');
    writeFileSync(oc_2_path, make_oc('oc_002', 'Second Capability'), 'utf8');

    const initial_hs = handshake_artifacts(root, { all: true });
    expect(initial_hs.updated_ids).toEqual(['oc_001', 'oc_002']);

    const after_hs = validate_workspace(root);
    expect(after_hs.drift_ids).toEqual([]);
    expect(after_hs.phase_counts['01_operational_capabilities'].agreed).toBe(2);

    const oc_2_before = readFileSync(oc_2_path, 'utf8');

    // Modify oc_001 after handshake
    const oc_1_edited = readFileSync(oc_1_path, 'utf8').replace(
      'Initial mission for oc_001.',
      'Updated mission for oc_001.',
    );
    writeFileSync(oc_1_path, oc_1_edited, 'utf8');

    const drift_report = validate_workspace(root);
    expect(drift_report.drift_ids).toEqual(['oc_001']);
    expect(drift_report.phase_counts['01_operational_capabilities'].modified).toBe(1);
    expect(drift_report.phase_counts['01_operational_capabilities'].agreed).toBe(1);

    // Re-handshake only oc_001
    const re_hs = handshake_artifacts(root, { id: 'oc_001' });
    expect(re_hs.updated_ids).toEqual(['oc_001']);
    expect(readFileSync(oc_2_path, 'utf8')).toBe(oc_2_before);

    const clean_report = validate_workspace(root);
    expect(clean_report.drift_ids).toEqual([]);
    expect(clean_report.phase_counts['01_operational_capabilities'].agreed).toBe(2);
  });
});
