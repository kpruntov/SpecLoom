import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { compute_coverage_gaps } from '../src/controllers/graph_controller.js';
import { init_workspace, validate_workspace } from '../src/controllers/validation_controller.js';
import { execute_mcp_tool } from '../src/interfaces/mcp_server.js';

const temp_dirs: string[] = [];

function make_temp_dir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'specloom_fc001_'));
  temp_dirs.push(dir);
  return dir;
}

afterEach(() => {
  while (temp_dirs.length > 0) {
    rmSync(temp_dirs.pop()!, { recursive: true, force: true });
  }
});

describe('fchain_001: Initialize workspace and validate specification integrity', () => {
  it('scaffolds five phase folders, schemas, and skills idempotently without overwriting specs', () => {
    const root = make_temp_dir();
    const first = init_workspace(root);

    expect(first.created_dirs).toHaveLength(5);
    expect(existsSync(join(root, '.specloom/01_operational_capabilities'))).toBe(true);
    expect(existsSync(join(root, '.specloom/05_functional_chains'))).toBe(true);
    expect(existsSync(join(root, 'schemas/operational_capability.schema.json'))).toBe(true);
    expect(existsSync(join(root, 'skills/operational_capabilities/SKILL.md'))).toBe(true);

    const custom_oc_path = join(root, '.specloom/01_operational_capabilities/oc_001_custom.md');
    writeFileSync(custom_oc_path, 'custom_marker', 'utf8');

    const second = init_workspace(root);
    expect(second.created_dirs).toHaveLength(0);
    expect(readFileSync(custom_oc_path, 'utf8')).toBe('custom_marker');
  });

  it('rejects malformed frontmatter, duplicate IDs, and broken references', () => {
    const root = make_temp_dir();
    init_workspace(root);

    const oc_content = `---
id: oc_001
type: operational_capability
title: Valid Operational Capability
status: draft
agreed_hash: null
operational_actors:
  - developer
operational_activities:
  - validate_specs
---

## Mission & Context
Context text.

## Operational Outcome
Outcome text.

## Operational Scenarios
1. Actor runs check.

## Mission Acceptance Checks
- [ ] Check one.
- [ ] Check two.
- [ ] Check three.

## Operational Constraints & Risks
Risk text.
`;

    writeFileSync(join(root, '.specloom/01_operational_capabilities/oc_001_a.md'), oc_content, 'utf8');
    writeFileSync(join(root, '.specloom/01_operational_capabilities/oc_001_b.md'), oc_content, 'utf8');

    writeFileSync(
      join(root, '.specloom/02_system_capabilities/sc_001_bad.md'),
      `---
id: sc_001
type: system_capability
title: Broken Reference Capability
status: draft
agreed_hash: null
realizes:
  - oc_999
system_actors:
  - human_operator
system_functions:
  - run_check
---

## System Purpose & Boundary
Purpose.

## External Interactions
Interactions.

## Business Rules & Constraints
Rules.

## System Acceptance Criteria
- [ ] Criteria one.
`,
      'utf8',
    );

    const broken_dir = join(root, '.specloom/03_logical_architecture');
    mkdirSync(broken_dir, { recursive: true });
    writeFileSync(join(broken_dir, 'lcomp_bad.md'), 'not_frontmatter', 'utf8');

    const report = validate_workspace(root);
    expect(report.ok).toBe(false);
    const codes = new Set(report.errors.map((e) => e.code));
    expect(codes.has('duplicate_id')).toBe(true);
    expect(codes.has('broken_reference')).toBe(true);
    expect(codes.has('parse_error')).toBe(true);
  });

  it('treats coverage gaps as advisory by default and fails only in strict mode, matching MCP output', () => {
    const root = make_temp_dir();
    init_workspace(root);

    writeFileSync(
      join(root, '.specloom/01_operational_capabilities/oc_001_unlinked.md'),
      `---
id: oc_001
type: operational_capability
title: Unlinked Capability
status: draft
agreed_hash: null
operational_actors:
  - developer
operational_activities:
  - check_specs
---

## Mission & Context
Context.

## Operational Outcome
Outcome.

## Operational Scenarios
1. Check runs.

## Mission Acceptance Checks
- [ ] Check one.
- [ ] Check two.
- [ ] Check three.

## Operational Constraints & Risks
Constraints.
`,
      'utf8',
    );

    const gaps = compute_coverage_gaps(root);
    expect(gaps.length).toBeGreaterThan(0);

    const default_report = validate_workspace(root, { strict: false, coverage_gaps: gaps });
    expect(default_report.ok).toBe(true);
    expect(default_report.coverage_gaps.length).toBeGreaterThan(0);

    const strict_report = validate_workspace(root, { strict: true, coverage_gaps: gaps });
    expect(strict_report.ok).toBe(false);

    const mcp_default = execute_mcp_tool('specloom_check', { dir: root, strict: false });
    expect(mcp_default.is_error).toBe(false);
    expect(JSON.parse(mcp_default.text)).toEqual(default_report);

    const mcp_strict = execute_mcp_tool('specloom_check', { dir: root, strict: true });
    expect(mcp_strict.is_error).toBe(true);
  });

  it('validates this repository specifications with zero errors', () => {
    const repo_root = resolve(process.cwd());
    const gaps = compute_coverage_gaps(repo_root);
    const report = validate_workspace(repo_root, { strict: false, coverage_gaps: gaps });
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.artifact_count).toBe(37);
  });

  it('allows declared system actors in sequence diagrams, node components without code_paths, and gates drafts in strict mode', () => {
    const root = make_temp_dir();
    init_workspace(root);

    writeFileSync(
      join(root, '.specloom/01_operational_capabilities/oc_001_demo.md'),
      `---
id: oc_001
type: operational_capability
title: Demo Mission
status: agreed
agreed_hash: placeholder
operational_actors:
  - household_member
operational_activities:
  - submit_entry
---

## Mission & Context
Context.

## Operational Outcome
Outcome.

## Operational Scenarios
1. Member submits entry.

## Mission Acceptance Checks
- [ ] Check one.
- [ ] Check two.
- [ ] Check three.

## Operational Constraints & Risks
Risks.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/02_system_capabilities/sc_001_demo.md'),
      `---
id: sc_001
type: system_capability
title: Demo System Capability
status: draft
agreed_hash: null
realizes:
  - oc_001
system_actors:
  - client_application
system_functions:
  - accept_entry
---

## System Purpose & Boundary
Purpose.

## External Interactions
Interactions.

## Business Rules & Constraints
Rules.

## System Acceptance Criteria
- [ ] Criterion one.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/03_logical_architecture/lcomp_001_gw.md'),
      `---
id: lcomp_001
type: logical_component
title: Gateway
status: draft
agreed_hash: null
component_role: interface
realizes:
  - sc_001
logical_functions:
  - accept_request
logical_interfaces:
  - gw_port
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
      join(root, '.specloom/04_physical_architecture/pcomp_001_gw.md'),
      `---
id: pcomp_001
type: physical_component
title: Gateway Module
status: draft
agreed_hash: null
pcomp_type: behavioral
component_role: interface
realizes:
  - lcomp_001
code_paths:
  - src/gw.ts
---

## Physical Boundary & Runtime
Runtime.

## Concrete Interfaces & Contracts
Contracts.

## Key Technical Decisions
Decisions.

## Deployment & Code Mapping
Mapping.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/04_physical_architecture/pcomp_002_host.md'),
      `---
id: pcomp_002
type: physical_component
title: Runtime Host
status: draft
agreed_hash: null
pcomp_type: node
component_role: deployment
hosts:
  - pcomp_001
---

## Physical Boundary & Runtime
Host node without code_paths.

## Concrete Interfaces & Contracts
None.

## Key Technical Decisions
No manifest required.

## Deployment & Code Mapping
Hosts pcomp_001.
`,
      'utf8',
    );

    writeFileSync(
      join(root, 'tests_placeholder.test.ts'),
      'export const ok = true;\n',
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/05_functional_chains/fchain_001_custom_actor.md'),
      `---
id: fchain_001
type: functional_chain
title: Custom Actor Flow
status: draft
agreed_hash: null
refinement_stage: physical_refined
realizes:
  - sc_001
logical_components:
  - lcomp_001
physical_components:
  - pcomp_001
test_paths:
  - tests_placeholder.test.ts
---

## Flow Objective & Trigger
Trigger.

## End-to-End Sequence

\`\`\`mermaid
sequenceDiagram
    participant client_application
    participant pcomp_001
    client_application->>pcomp_001: send_entry
\`\`\`

## Verification Criteria
- [ ] Criterion one.
`,
      'utf8',
    );

    const gaps = compute_coverage_gaps(root);
    const default_report = validate_workspace(root, { strict: false, coverage_gaps: gaps });
    expect(default_report.errors).toEqual([]);
    expect(default_report.ok).toBe(true);
    expect(default_report.draft_ids).toContain('sc_001');

    const strict_report = validate_workspace(root, { strict: true, coverage_gaps: gaps });
    expect(strict_report.ok).toBe(false);
    expect(strict_report.draft_ids.length).toBeGreaterThan(0);

    // Behavioral without code_paths fails schema; physical_refined without edges fails empty_sequence_diagram
    writeFileSync(
      join(root, '.specloom/04_physical_architecture/pcomp_003_bad_behavioral.md'),
      `---
id: pcomp_003
type: physical_component
title: Missing Paths Behavioral
status: draft
agreed_hash: null
pcomp_type: behavioral
component_role: controller
---

## Physical Boundary & Runtime
Runtime.

## Concrete Interfaces & Contracts
Contracts.

## Key Technical Decisions
Decisions.

## Deployment & Code Mapping
Mapping.
`,
      'utf8',
    );
    writeFileSync(
      join(root, '.specloom/05_functional_chains/fchain_002_empty_seq.md'),
      `---
id: fchain_002
type: functional_chain
title: Empty Sequence Flow
status: draft
agreed_hash: null
refinement_stage: physical_refined
realizes:
  - sc_001
logical_components:
  - lcomp_001
physical_components:
  - pcomp_001
test_paths:
  - tests_placeholder.test.ts
---

## Flow Objective & Trigger
Trigger.

## End-to-End Sequence

\`\`\`mermaid
sequenceDiagram
    participant undeclared_actor
    Note over undeclared_actor: no edges
\`\`\`

## Verification Criteria
- [ ] Criterion one.
`,
      'utf8',
    );

    const bad_report = validate_workspace(root);
    const bad_codes = new Set(bad_report.errors.map((e) => e.code));
    expect(bad_codes.has('schema_validation_failed')).toBe(true);
    expect(bad_codes.has('empty_sequence_diagram')).toBe(true);
    expect(bad_codes.has('unknown_sequence_participant')).toBe(true);
  });

  it('executes CLI and MCP entrypoints when invoked through symlinked npm bin shims', () => {
    const bin_dir = make_temp_dir();
    const repo_root = resolve(process.cwd());
    const pkg = JSON.parse(readFileSync(join(repo_root, 'package.json'), 'utf8')) as {
      version: string;
    };

    const cli_dist = join(repo_root, 'dist/interfaces/cli.js');
    const cli_symlink = join(bin_dir, 'loom');
    symlinkSync(cli_dist, cli_symlink);

    const cli_out = execFileSync(process.execPath, [cli_symlink, '--version'], {
      encoding: 'utf8',
      timeout: 5000,
    });
    expect(cli_out.trim()).toBe(pkg.version);

    const mcp_dist = join(repo_root, 'dist/interfaces/mcp_server.js');
    const mcp_symlink = join(bin_dir, 'loom-server');
    symlinkSync(mcp_dist, mcp_symlink);

    const init_request = `${JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'symlink_test', version: '1.0.0' },
      },
    })}\n`;

    const mcp_out = execFileSync(process.execPath, [mcp_symlink], {
      input: init_request,
      encoding: 'utf8',
      timeout: 5000,
    });
    expect(mcp_out).toContain('specloom-mcp');
  });
});
