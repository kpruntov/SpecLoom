import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  compute_files_impact,
  compute_impact,
  list_git_changed_files,
} from '../src/controllers/graph_controller.js';
import { init_workspace } from '../src/controllers/validation_controller.js';
import { format_file_impact_report } from '../src/interfaces/formatters.js';
import { execute_mcp_tool } from '../src/interfaces/mcp_server.js';

const temp_dirs: string[] = [];

function make_temp_dir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'specloom_fc003_'));
  temp_dirs.push(dir);
  return dir;
}

afterEach(() => {
  while (temp_dirs.length > 0) {
    rmSync(temp_dirs.pop()!, { recursive: true, force: true });
  }
});

describe('fchain_003: Build derived graph and compute change blast radius', () => {
  it('computes transitive upstream, downstream, mapped paths, and optional @spec mentions', () => {
    const repo_root = resolve(process.cwd());
    const impact = compute_impact(repo_root, 'oc_002');

    expect(impact.target_id).toBe('oc_002');
    expect(impact.upstream).toEqual([]);
    expect(impact.downstream).toContain('sc_003');
    expect(impact.downstream).toContain('lcomp_004');
    expect(impact.downstream).toContain('pcomp_005');
    expect(impact.downstream).toContain('fchain_003');
    expect(impact.code_paths).toContain('src/controllers/graph_controller.ts');
    expect(impact.test_paths).toContain('tests/fchain_003_compute_impact.test.ts');
  });

  it('includes optional @spec mentions when present and never errors when absent', () => {
    const root = make_temp_dir();
    init_workspace(root);

    writeFileSync(
      join(root, '.specloom/01_operational_capabilities/oc_001_core.md'),
      `---
id: oc_001
type: operational_capability
title: Core Capability
status: draft
agreed_hash: null
operational_actors:
  - developer
operational_activities:
  - write_code
---

## Mission & Context
Context.

## Operational Outcome
Outcome.

## Operational Scenarios
1. Step one.

## Mission Acceptance Checks
- [ ] Check one.
- [ ] Check two.
- [ ] Check three.

## Operational Constraints & Risks
Risks.
`,
      'utf8',
    );

    writeFileSync(join(root, 'helper_with_tag.ts'), '// @spec oc_001\nexport const x = 1;\n', 'utf8');
    writeFileSync(join(root, 'helper_without_tag.ts'), 'export const y = 2;\n', 'utf8');

    const impact = compute_impact(root, 'oc_001');
    expect(impact.optional_code_mentions).toEqual(['helper_with_tag.ts']);
    expect(existsSync(join(root, '.specloom/.lock'))).toBe(false);
    expect(existsSync(join(root, '.specloom/graph.db'))).toBe(false);
  });

  it('serves deterministic results across concurrent MCP impact invocations', async () => {
    const repo_root = resolve(process.cwd());
    const calls = await Promise.all([
      Promise.resolve(execute_mcp_tool('specloom_impact', { dir: repo_root, id: 'sc_003' })),
      Promise.resolve(execute_mcp_tool('specloom_impact', { dir: repo_root, id: 'sc_003' })),
      Promise.resolve(execute_mcp_tool('specloom_impact', { dir: repo_root, id: 'sc_003' })),
    ]);

    for (const res of calls) {
      expect(res.is_error).toBe(false);
    }
    expect(calls[0].text).toBe(calls[1].text);
    expect(calls[1].text).toBe(calls[2].text);
  });

  it('computes reverse changed-file impact and detects git working-tree modifications', () => {
    const repo_root = resolve(process.cwd());
    const report = compute_files_impact(repo_root, [
      './src/controllers/graph_controller.ts',
      'README.md',
    ]);

    expect(report.owning_pcomps).toEqual(['pcomp_005']);
    expect(report.affected_fchains).toContain('fchain_003');
    expect(report.recommended_test_paths).toContain('tests/fchain_003_compute_impact.test.ts');
    expect(report.upstream_contracts).toContain('oc_002');
    expect(report.upstream_contracts).toContain('sc_003');
    expect(report.upstream_contracts).toContain('lcomp_004');
    expect(report.unmapped_files).toEqual(['README.md']);

    const formatted = format_file_impact_report(report);
    expect(formatted).toContain('Owning pcomps: pcomp_005');
    expect(formatted).toContain('Unmapped files: README.md');

    const mcp_res = execute_mcp_tool('specloom_impact', {
      dir: repo_root,
      files: ['src/controllers/graph_controller.ts'],
    });
    expect(mcp_res.is_error).toBe(false);
    expect(JSON.parse(mcp_res.text).owning_pcomps).toEqual(['pcomp_005']);

    // Verify list_git_changed_files inside an isolated temp git repository
    const git_root = make_temp_dir();
    execFileSync('git', ['init'], { cwd: git_root, stdio: 'ignore' });
    writeFileSync(join(git_root, 'tracked.ts'), 'export const a = 1;\n', 'utf8');
    execFileSync('git', ['add', 'tracked.ts'], { cwd: git_root, stdio: 'ignore' });
    execFileSync(
      'git',
      ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-m', 'init'],
      { cwd: git_root, stdio: 'ignore' },
    );
    writeFileSync(join(git_root, 'tracked.ts'), 'export const a = 2;\n', 'utf8');
    writeFileSync(join(git_root, 'untracked.ts'), 'export const b = 3;\n', 'utf8');

    const changed = list_git_changed_files(git_root);
    expect(changed).toEqual(['tracked.ts', 'untracked.ts']);

    const junit_file = join(git_root, 'junit.xml');
    writeFileSync(
      junit_file,
      '<testsuite name="tests/fchain_003_compute_impact.test.ts" tests="2"><testcase classname="fc003" name="a" file="tests/fchain_003_compute_impact.test.ts"/><testcase classname="fc003" name="b" file="tests/fchain_003_compute_impact.test.ts"/></testsuite>',
      'utf8',
    );
    const md_res = execute_mcp_tool('specloom_impact', {
      dir: repo_root,
      files: ['src/controllers/graph_controller.ts', 'README.md'],
      format: 'md',
      junit_path: junit_file,
    });
    expect(md_res.is_error).toBe(false);
    expect(md_res.text).toContain('<!-- specloom-pr-impact -->');
    expect(md_res.text).toContain('### SpecLoom PR Impact');
    expect(md_res.text).toContain('`pcomp_005`');
    expect(md_res.text).toContain('`fchain_003`');
    expect(md_res.text).toContain('`passed`');
    expect(md_res.text).toContain('2/2');
  });
});
