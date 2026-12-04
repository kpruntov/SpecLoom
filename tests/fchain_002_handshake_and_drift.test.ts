import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { compute_stale_children } from '../src/controllers/graph_controller.js';
import {
  handshake_artifacts,
  init_workspace,
  validate_workspace,
} from '../src/controllers/validation_controller.js';
import { compute_canonical_hash } from '../src/domain/hasher.js';
import { confirm_multi_handshake } from '../src/interfaces/cli.js';
import { execute_mcp_tool } from '../src/interfaces/mcp_server.js';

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

  it('supports dry-run previews, exact phase aliases, stale-child tracking, and multi-handshake confirmation', async () => {
    const root = make_temp_dir();
    init_workspace(root);

    const oc_path = join(root, '.specloom/01_operational_capabilities/oc_001_parent.md');
    const sc_path = join(root, '.specloom/02_system_capabilities/sc_001_child.md');

    writeFileSync(
      oc_path,
      `---
id: oc_001
type: operational_capability
title: Parent Capability
status: draft
agreed_hash: null
operational_actors:
  - developer
operational_activities:
  - plan_work
---

## Mission & Context
Initial mission.

## Operational Outcome
Initial outcome.

## Operational Scenarios
1. Developer plans.

## Mission Acceptance Checks
- [ ] Check A.
- [ ] Check B.
- [ ] Check C.

## Operational Constraints & Risks
Constraints.
`,
      'utf8',
    );

    writeFileSync(
      sc_path,
      `---
id: sc_001
type: system_capability
title: Child System Capability
status: draft
agreed_hash: null
realizes:
  - oc_001
system_actors:
  - developer
system_functions:
  - run_work
quality_attributes:
  - determinism
constraints:
  - single_source
---

## System Purpose & Boundary
Purpose.

## External Interactions
- Developer invokes command.

## Business Rules & Constraints
- Deterministic output.

## System Acceptance Criteria
- [ ] Works cleanly.
`,
      'utf8',
    );

    // Dry-run leaves files untouched while reporting targets
    const oc_before = readFileSync(oc_path, 'utf8');
    const dry_res = handshake_artifacts(root, { phase: 'oc', dry_run: true });
    expect(dry_res.dry_run).toBe(true);
    expect(dry_res.updated_ids).toEqual(['oc_001']);
    expect(readFileSync(oc_path, 'utf8')).toBe(oc_before);

    // MCP dry-run handshake
    const mcp_dry = execute_mcp_tool('specloom_handshake', {
      dir: root,
      phase: 'operational_capability',
      dry_run: true,
    });
    expect(mcp_dry.is_error).toBe(false);
    expect(JSON.parse(mcp_dry.text).updated_ids).toEqual(['oc_001']);
    expect(readFileSync(oc_path, 'utf8')).toBe(oc_before);

    // Substring or unknown --phase values fail with valid options listed
    expect(() => handshake_artifacts(root, { phase: 'operational' })).toThrow(
      /Invalid --phase "operational".*Valid values:/,
    );
    expect(() => handshake_artifacts(root, { phase: 'unknown_phase' })).toThrow(
      /01_operational_capabilities/,
    );

    // Exact phase forms succeed
    expect(handshake_artifacts(root, { phase: '01_operational_capabilities' }).updated_ids).toEqual([
      'oc_001',
    ]);
    expect(handshake_artifacts(root, { phase: 'sc' }).updated_ids).toEqual(['sc_001']);
    expect(compute_stale_children(root)).toEqual([]);

    // Modifying oc_001 marks agreed child sc_001 as stale
    writeFileSync(oc_path, readFileSync(oc_path, 'utf8').replace('Initial mission.', 'Edited mission.'), 'utf8');
    const stale = compute_stale_children(root);
    expect(stale).toEqual([
      {
        id: 'sc_001',
        type: 'system_capability',
        title: 'Child System Capability',
        modified_parents: ['oc_001'],
      },
    ]);

    const mcp_status = execute_mcp_tool('specloom_status', { dir: root });
    expect(mcp_status.is_error).toBe(false);
    expect(JSON.parse(mcp_status.text).stale_children).toEqual(stale);

    // Re-handshaking oc_001 clears stale state
    handshake_artifacts(root, { id: 'oc_001' });
    expect(compute_stale_children(root)).toEqual([]);

    // Confirmation helper accepts y/yes and rejects n/empty
    expect(await confirm_multi_handshake(['oc_001', 'sc_001'], async () => 'y')).toBe(true);
    expect(await confirm_multi_handshake(['oc_001', 'sc_001'], async () => 'YES')).toBe(true);
    expect(await confirm_multi_handshake(['oc_001', 'sc_001'], async () => 'n')).toBe(false);
    expect(await confirm_multi_handshake(['oc_001', 'sc_001'], async () => '')).toBe(false);
  });
});
