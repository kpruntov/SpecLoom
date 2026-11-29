import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { compute_coverage_gaps } from '../src/controllers/graph_controller.js';
import {
  compute_readiness_rollup,
  export_stakeholder_report,
} from '../src/controllers/report_controller.js';
import { init_workspace } from '../src/controllers/validation_controller.js';

const temp_dirs: string[] = [];

function make_temp_dir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'specloom_fc005_'));
  temp_dirs.push(dir);
  return dir;
}

afterEach(() => {
  while (temp_dirs.length > 0) {
    rmSync(temp_dirs.pop()!, { recursive: true, force: true });
  }
});

describe('fchain_005: Roll up chain verification and export stakeholder documentation', () => {
  it('rolls up readiness from functional chains to system and operational capabilities', () => {
    const repo_root = resolve(process.cwd());
    const rollup = compute_readiness_rollup(repo_root);

    expect(rollup.functional_chains).toHaveLength(6);
    expect(rollup.system_capabilities).toHaveLength(9);
    expect(rollup.operational_capabilities).toHaveLength(6);

    for (const oc of rollup.operational_capabilities) {
      expect(oc.mission_checks?.length).toBeGreaterThanOrEqual(3);
      expect(oc.total_chain_count).toBeGreaterThan(0);
    }
  });

  it('exports deterministic Markdown across all five Arcadia phases preserving Mermaid diagrams', () => {
    const repo_root = resolve(process.cwd());
    const temp_ws = make_temp_dir();
    cpSync(join(repo_root, '.specloom'), join(temp_ws, '.specloom'), { recursive: true });
    const out_a = join(temp_ws, 'docs', 'report_a.md');
    const out_b = join(temp_ws, 'docs', 'report_b.md');

    const res_a = export_stakeholder_report(temp_ws, 'docs/report_a.md');
    const res_b = export_stakeholder_report(temp_ws, 'docs/report_b.md');

    const text_a = readFileSync(out_a, 'utf8');
    const text_b = readFileSync(out_b, 'utf8');
    expect(res_a.markdown).toBe(text_a);
    expect(res_b.markdown).toBe(text_b);
    expect(text_a).toBe(text_b);
    expect(text_a).toContain('## Mission Acceptance Summary');
    expect(text_a).toContain('## 1. Operational Capabilities (6)');
    expect(text_a).toContain('## 5. Functional Chains (6)');
    expect(text_a).toContain('```mermaid');
  });

  it('surfaces missing test_paths on physical_refined chains as readiness warnings', () => {
    const root = make_temp_dir();
    init_workspace(root);

    writeFileSync(
      join(root, '.specloom/03_logical_architecture/lcomp_001_core.md'),
      `---
id: lcomp_001
type: logical_component
title: Core Logic
status: draft
agreed_hash: null
component_role: controller
logical_functions:
  - do_work
logical_interfaces:
  - work_port
---

## Logical Responsibility & Boundary
Boundary.

## Allocated Logical Functions
Functions.

## Logical Exchanges & Domain Concepts
Exchanges.

## Design Rationale & Cohesion
Cohesion.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/05_functional_chains/fchain_001_missing_test.md'),
      `---
id: fchain_001
type: functional_chain
title: Missing Test Flow
status: draft
agreed_hash: null
refinement_stage: physical_refined
logical_components:
  - lcomp_001
test_paths:
  - tests/does_not_exist.test.ts
---

## Flow Objective & Trigger
Objective.

## End-to-End Sequence
Sequence.

## Verification Criteria
- [ ] Criterion one.
`,
      'utf8',
    );

    const rollup = compute_readiness_rollup(root);
    expect(rollup.functional_chains[0].ready).toBe(false);
    expect(rollup.functional_chains[0].missing_test_paths).toEqual(['tests/does_not_exist.test.ts']);

    const gaps = compute_coverage_gaps(root);
    expect(gaps.some((g) => g.code === 'missing_test_file')).toBe(true);
  });
});
