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
    expect(readFileSync(join(root, '.specloom/overview.md'), 'utf8')).toContain('## What It Is');
    expect(readFileSync(join(root, '.agents/skills/specloom_operational_capabilities/SKILL.md'), 'utf8')).toContain(
      'name: specloom_operational_capabilities',
    );
    expect(readFileSync(join(root, 'AGENTS.md'), 'utf8')).toContain('<!-- specloom:start -->');
    expect(readFileSync(join(root, '.github/agents/specloom.agent.md'), 'utf8')).toContain(
      'name: SpecLoom',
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
    writeFileSync(
      join(root, '.agents/skills/specloom_operational_capabilities/SKILL.md'),
      'outdated native skill',
      'utf8',
    );
    mkdirSync(join(root, 'skills/operational_capabilities'), { recursive: true });
    writeFileSync(join(root, 'skills/operational_capabilities/SKILL.md'), 'outdated skill', 'utf8');
    writeFileSync(
      join(root, 'AGENTS.md'),
      '# Custom Header\nKeep this custom note.\n\n<!-- specloom:start -->\nold block\n<!-- specloom:end -->\n\nKeep footer.\n',
      'utf8',
    );
    writeFileSync(join(root, '.github/agents/specloom.agent.md'), 'outdated agent', 'utf8');

    const upgraded = upgrade_workspace(root);
    expect(upgraded.updated_files).toContain('schemas/operational_capability.schema.json');
    expect(upgraded.updated_files).toContain('.agents/skills/specloom_operational_capabilities/SKILL.md');
    expect(upgraded.updated_files).toContain('skills/operational_capabilities/SKILL.md');
    expect(upgraded.updated_files).toContain('AGENTS.md');
    expect(upgraded.updated_files).toContain('.github/agents/specloom.agent.md');
    expect(readFileSync(join(root, 'schemas/operational_capability.schema.json'), 'utf8')).toContain(
      '"operational_capability"',
    );
    expect(readFileSync(join(root, '.agents/skills/specloom_operational_capabilities/SKILL.md'), 'utf8')).toContain(
      'ASD-STE100',
    );
    expect(readFileSync(join(root, 'skills/operational_capabilities/SKILL.md'), 'utf8')).toContain(
      'ASD-STE100',
    );
    const updated_agents = readFileSync(join(root, 'AGENTS.md'), 'utf8');
    expect(updated_agents).toContain('Keep this custom note.');
    expect(updated_agents).toContain('Keep footer.');
    expect(updated_agents).toContain('specloom status --progress');
    expect(updated_agents).toContain('specloom impact --changed');
    expect(updated_agents).not.toContain('old block');
    const updated_github_agent = readFileSync(join(root, '.github/agents/specloom.agent.md'), 'utf8');
    expect(updated_github_agent).toContain('name: SpecLoom');
    expect(updated_github_agent).toContain('specloom impact --changed');
    expect(readFileSync(user_oc_path, 'utf8')).toBe(user_oc_before);
  });

  it('detects runtime_stack from manifests and infers component_role from path conventions', () => {
    const root = make_temp_dir();
    mkdirSync(join(root, 'src/storage'), { recursive: true });
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        name: 'demo',
        devDependencies: { typescript: '^5.8.0', vitest: '^5.0.0' },
      }),
      'utf8',
    );
    writeFileSync(join(root, 'src/storage/repo.ts'), 'export class Repo {}\n', 'utf8');

    const result = onboard_target_slice(root, ['src/storage'], 'User Repo');
    expect(result.detected_runtime_stack).toEqual(['nodejs', 'typescript', 'vitest']);
    expect(result.inferred_role).toBe('storage');

    const pcomp_text = readFileSync(join(root, result.created_files[3]), 'utf8');
    expect(pcomp_text).toContain('component_role: storage');
    expect(pcomp_text).toContain('runtime_stack:');
    expect(pcomp_text).toContain('  - vitest');

    const report = validate_workspace(root);
    expect(report.errors).toEqual([]);
  });

  it('refreshes requested and auto-detected harness adapters without overwriting .specloom/ specs', () => {
    const root = make_temp_dir();
    mkdirSync(join(root, 'src/core'), { recursive: true });
    writeFileSync(join(root, 'src/core/app.ts'), 'export const app = 1;\n', 'utf8');
    mkdirSync(join(root, '.claude'), { recursive: true });

    const onboarded = onboard_target_slice(root, ['src/core'], 'Core');
    const oc_path = join(root, onboarded.created_files[0]);
    const oc_before = readFileSync(oc_path, 'utf8');

    writeFileSync(join(root, '.claude/commands/specloom-draft.md'), 'old_claude', 'utf8');
    const upgraded = upgrade_workspace(root, { harness: ['cursor'] });

    expect(upgraded.updated_files).toContain('.claude/commands/specloom-draft.md');
    expect(upgraded.updated_files).toContain('.cursor/rules/specloom.mdc');
    expect(upgraded.updated_files).toContain('.cursor/commands/specloom-impact.md');
    expect(readFileSync(join(root, '.claude/commands/specloom-draft.md'), 'utf8')).toContain(
      'Challenge Before Drafting',
    );
    expect(readFileSync(oc_path, 'utf8')).toBe(oc_before);
  });
});
