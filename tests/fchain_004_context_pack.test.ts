import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  assemble_context_pack,
  render_context_pack_markdown,
} from '../src/controllers/context_controller.js';
import { lint_workspace } from '../src/controllers/validation_controller.js';
import { execute_mcp_tool } from '../src/interfaces/mcp_server.js';

const temp_dirs: string[] = [];

function make_temp_dir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'specloom_fc004_'));
  temp_dirs.push(dir);
  return dir;
}

afterEach(() => {
  while (temp_dirs.length > 0) {
    rmSync(temp_dirs.pop()!, { recursive: true, force: true });
  }
});

describe('fchain_004: Assemble self-contained worker context pack', () => {
  it('slices target chain, participating components, upstream capabilities, and mapped paths while excluding unrelated nodes', () => {
    const repo_root = resolve(process.cwd());
    const pack = assemble_context_pack(repo_root, 'fchain_004');

    expect(pack.target.id).toBe('fchain_004');
    const component_ids = pack.related_components.map((c) => c.id);
    expect(component_ids).toContain('pcomp_006');
    expect(component_ids).toContain('lcomp_005');
    expect(component_ids).not.toContain('pcomp_008');
    expect(component_ids).not.toContain('lcomp_007');

    const upstream_ids = pack.upstream.map((u) => u.id);
    expect(upstream_ids).toContain('sc_004');
    expect(upstream_ids).toContain('oc_004');
    expect(upstream_ids).not.toContain('sc_008');
    expect(upstream_ids).not.toContain('oc_006');

    expect(pack.code_paths).toContain('src/controllers/context_controller.ts');
    expect(pack.test_paths).toEqual(['tests/fchain_004_context_pack.test.ts']);
  });

  it('produces deterministic JSON and Markdown outputs across concurrent requests', async () => {
    const repo_root = resolve(process.cwd());
    const pack_a = assemble_context_pack(repo_root, 'fchain_004');
    const pack_b = assemble_context_pack(repo_root, 'fchain_004');

    expect(JSON.stringify(pack_a)).toBe(JSON.stringify(pack_b));
    expect(render_context_pack_markdown(pack_a)).toBe(render_context_pack_markdown(pack_b));

    const [mcp_json, mcp_md] = await Promise.all([
      Promise.resolve(
        execute_mcp_tool('specloom_context', { dir: repo_root, id: 'fchain_004', format: 'json' }),
      ),
      Promise.resolve(
        execute_mcp_tool('specloom_context', { dir: repo_root, id: 'fchain_004', format: 'md' }),
      ),
    ]);

    expect(mcp_json.is_error).toBe(false);
    expect(mcp_md.is_error).toBe(false);
    expect(mcp_md.text).toContain('# Context Pack: fchain_004');
    expect(mcp_md.text).toContain('src/controllers/context_controller.ts');
  });

  it('attaches referencing functional chain tests and criteria to physical_component context packs and supports --slice', () => {
    const repo_root = resolve(process.cwd());
    const pcomp_pack = assemble_context_pack(repo_root, 'pcomp_006');

    expect(pcomp_pack.test_paths).toEqual(['tests/fchain_004_context_pack.test.ts']);
    expect(pcomp_pack.referencing_chains).toHaveLength(1);
    expect(pcomp_pack.referencing_chains[0].id).toBe('fchain_004');
    expect(pcomp_pack.referencing_chains[0].verification_criteria.length).toBeGreaterThanOrEqual(4);

    const pcomp_md = render_context_pack_markdown(pcomp_pack);
    expect(pcomp_md).toContain('## Referencing Functional Chains & Verification Criteria');
    expect(pcomp_md).toContain('tests/fchain_004_context_pack.test.ts');

    const sliced = assemble_context_pack(repo_root, 'pcomp_004', { slice: 'fchain_002' });
    expect(sliced.referencing_chains.map((c) => c.id)).toEqual(['fchain_002']);
    expect(sliced.test_paths).toEqual(['tests/fchain_002_handshake_and_drift.test.ts']);

    const mcp_sliced = execute_mcp_tool('specloom_context', {
      dir: repo_root,
      id: 'pcomp_004',
      slice: 'fchain_002',
      format: 'json',
    });
    expect(mcp_sliced.is_error).toBe(false);
    expect(JSON.parse(mcp_sliced.text).test_paths).toEqual([
      'tests/fchain_002_handshake_and_drift.test.ts',
    ]);

    expect(() => assemble_context_pack(repo_root, 'pcomp_006', { slice: 'fchain_001' })).toThrow(
      /not a functional_chain referencing/,
    );
    expect(() => assemble_context_pack(repo_root, 'fchain_004', { slice: 'fchain_004' })).toThrow(
      /--slice is only supported/,
    );
  });

  it('attaches optional .specloom/progress.yaml state and note to target, dependencies, and chains', () => {
    const repo_root = resolve(process.cwd());
    const temp_ws = make_temp_dir();
    cpSync(join(repo_root, '.specloom'), join(temp_ws, '.specloom'), { recursive: true });
    rmSync(join(temp_ws, '.specloom', 'progress.yaml'), { force: true });

    expect(assemble_context_pack(temp_ws, 'pcomp_006').progress).toEqual({});

    writeFileSync(
      join(temp_ws, '.specloom', 'progress.yaml'),
      `pcomp_006:
  state: in_progress
  note: "Adding delivery progress metadata"
pcomp_004:
  state: implemented
fchain_004:
  state: verified
  note: "End-to-end chain verified"
`,
      'utf8',
    );

    const pack = assemble_context_pack(temp_ws, 'pcomp_006');
    expect(pack.overview?.name).toBe('SpecLoom');
    expect(pack.progress).toEqual({
      pcomp_006: { state: 'in_progress', note: 'Adding delivery progress metadata' },
      pcomp_004: { state: 'implemented' },
      fchain_004: { state: 'verified', note: 'End-to-end chain verified' },
    });

    const md = render_context_pack_markdown(pack);
    expect(md).toContain('- Project: **SpecLoom** —');
    expect(pack.estimated_tokens).toBeGreaterThan(0);
    expect(md).toContain(`- Estimated size: ~${pack.estimated_tokens} tokens`);
    expect(md).toContain('## Delivery Progress');
    expect(md).toContain('- `pcomp_006`: `in_progress` — Adding delivery progress metadata');
    expect(md).toContain('- `fchain_004`: `verified` — End-to-end chain verified');
  });

  it('emits advisory context_budget_exceeded lint warnings when a slice exceeds threshold', () => {
    const repo_root = resolve(process.cwd());
    const warnings = lint_workspace(repo_root, undefined, { context_budget_tokens: 100 });
    expect(warnings.some((w) => w.code === 'context_budget_exceeded')).toBe(true);
  });
});
