import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { onboard_target_slice } from '../src/controllers/brownfield_controller.js';
import { compute_coverage_gaps } from '../src/controllers/graph_controller.js';
import {
  upgrade_workspace,
  validate_workspace,
} from '../src/controllers/validation_controller.js';

const temp_dirs: string[] = [];

function make_temp_dir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'specloom_fc006_'));
  temp_dirs.push(dir);
  return dir;
}

afterEach(() => {
  while (temp_dirs.length > 0) {
    rmSync(temp_dirs.pop()!, { recursive: true, force: true });
  }
});

describe('fchain_006: Onboard brownfield slice and upgrade workspace assets', () => {
  it('onboards targeted code paths without touching source code and validates partially modeled repo', () => {
    const root = make_temp_dir();
    mkdirSync(join(root, 'src/billing'), { recursive: true });
    mkdirSync(join(root, 'src/legacy_untouched'), { recursive: true });
    mkdirSync(join(root, 'tests'), { recursive: true });

    const billing_src = join(root, 'src/billing/invoice.ts');
    const billing_test = join(root, 'tests/billing.test.ts');
    writeFileSync(billing_src, 'export function create_invoice() { return 1; }\n', 'utf8');
    writeFileSync(billing_test, 'export const test_placeholder = true;\n', 'utf8');
    writeFileSync(join(root, 'src/legacy_untouched/old.ts'), 'export const old = 0;\n', 'utf8');

    const result = onboard_target_slice(root, ['src/billing', 'tests/billing.test.ts'], 'Billing');

    expect(result.created_files).toHaveLength(5);
    expect(result.discovered_code_paths).toEqual(['src/billing/invoice.ts']);
    expect(result.discovered_test_paths).toEqual(['tests/billing.test.ts']);
    expect(readFileSync(billing_src, 'utf8')).toBe(
      'export function create_invoice() { return 1; }\n',
    );

    const gaps = compute_coverage_gaps(root);
    expect(gaps.some((g) => g.code === 'unrefined_functional_chain')).toBe(true);
    const report = validate_workspace(root, { strict: false, coverage_gaps: gaps });
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
  });

  it('upgrades bundled schemas and skills without overwriting user specification files', () => {
    const root = make_temp_dir();
    mkdirSync(join(root, 'src/auth'), { recursive: true });
    writeFileSync(join(root, 'src/auth/login.ts'), 'export const login = () => true;\n', 'utf8');

    const onboarded = onboard_target_slice(root, ['src/auth'], 'Auth');
    const user_oc_path = join(root, onboarded.created_files[0]);
    const user_oc_before = readFileSync(user_oc_path, 'utf8');

    writeFileSync(join(root, 'schemas/operational_capability.schema.json'), '{"outdated":true}', 'utf8');
    writeFileSync(join(root, 'skills/operational_capabilities/SKILL.md'), 'outdated skill', 'utf8');

    const upgraded = upgrade_workspace(root);
    expect(upgraded.updated_files).toContain('schemas/operational_capability.schema.json');
    expect(upgraded.updated_files).toContain('skills/operational_capabilities/SKILL.md');
    expect(readFileSync(join(root, 'schemas/operational_capability.schema.json'), 'utf8')).toContain(
      '"operational_capability"',
    );
    expect(readFileSync(join(root, 'skills/operational_capabilities/SKILL.md'), 'utf8')).toContain(
      'ASD-STE100',
    );
    expect(readFileSync(user_oc_path, 'utf8')).toBe(user_oc_before);
  });
});
