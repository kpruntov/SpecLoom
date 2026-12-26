import { execFileSync } from 'node:child_process';
import {
  cpSync,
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
import {
  init_workspace,
  lint_workspace,
  validate_workspace,
} from '../src/controllers/validation_controller.js';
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
  it('scaffolds five phase folders, overview, schemas, native .agents skills, and AGENTS.md idempotently without overwriting specs', () => {
    const root = make_temp_dir();
    const first = init_workspace(root);

    expect(first.created_dirs).toHaveLength(5);
    expect(existsSync(join(root, '.specloom/01_operational_capabilities'))).toBe(true);
    expect(existsSync(join(root, '.specloom/05_functional_chains'))).toBe(true);
    expect(existsSync(join(root, '.specloom/overview.md'))).toBe(true);
    expect(existsSync(join(root, 'schemas/operational_capability.schema.json'))).toBe(true);
    expect(existsSync(join(root, '.agents/skills/specloom_operational_capabilities/SKILL.md'))).toBe(
      true,
    );
    expect(readFileSync(join(root, '.agents/skills/specloom_operational_capabilities/SKILL.md'), 'utf8')).toContain(
      'name: specloom_operational_capabilities',
    );
    expect(existsSync(join(root, 'AGENTS.md'))).toBe(true);
    expect(readFileSync(join(root, 'AGENTS.md'), 'utf8')).toContain('<!-- specloom:start -->');
    expect(existsSync(join(root, '.github/agents/specloom.agent.md'))).toBe(true);
    const agent_md = readFileSync(join(root, '.github/agents/specloom.agent.md'), 'utf8');
    expect(agent_md).toContain('name: SpecLoom');
    expect(agent_md).toContain('.agents/skills/specloom_operational_capabilities/SKILL.md');

    const custom_oc_path = join(root, '.specloom/01_operational_capabilities/oc_001_custom.md');
    writeFileSync(custom_oc_path, 'custom_marker', 'utf8');
    writeFileSync(join(root, '.specloom/overview.md'), 'custom_overview', 'utf8');
    writeFileSync(join(root, '.github/agents/specloom.agent.md'), 'custom_agent', 'utf8');
    const agents_before = readFileSync(join(root, 'AGENTS.md'), 'utf8');

    const second = init_workspace(root);
    expect(second.created_dirs).toHaveLength(0);
    expect(second.skipped_files).toContain('.specloom/overview.md');
    expect(second.skipped_files).toContain('AGENTS.md');
    expect(second.skipped_files).toContain('.github/agents/specloom.agent.md');
    expect(readFileSync(custom_oc_path, 'utf8')).toBe('custom_marker');
    expect(readFileSync(join(root, '.specloom/overview.md'), 'utf8')).toBe('custom_overview');
    expect(readFileSync(join(root, '.github/agents/specloom.agent.md'), 'utf8')).toBe('custom_agent');
    expect(readFileSync(join(root, 'AGENTS.md'), 'utf8')).toBe(agents_before);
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
interfaces:
  - run_demo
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

  it('validates multi-block dual-level sequences with effective pcomp roles and emits non-blocking advisories and lint warnings', () => {
    const root = make_temp_dir();
    init_workspace(root);

    writeFileSync(
      join(root, '.specloom/01_operational_capabilities/oc_001_sync.md'),
      `---
id: oc_001
type: operational_capability
title: Sync Data Capability
status: draft
agreed_hash: null
operational_actors:
  - operator
operational_activities:
  - sync_data
---

## Mission & Context
Operator syncs data.

## Operational Outcome
Data stays aligned.

## Operational Scenarios
1. Operator runs sync.

## Mission Acceptance Checks
- [ ] Check A.
- [ ] Check B.

## Operational Constraints & Risks
No policy exceptions allowed.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/02_system_capabilities/sc_001_sync.md'),
      `---
id: sc_001
type: system_capability
title: System Sync
status: draft
agreed_hash: null
realizes:
  - oc_001
system_actors:
  - operator
system_functions:
  - run_sync
---

## System Purpose & Boundary
This description intentionally uses well over twenty five words inside one single active sentence so the advisory lint checker clearly flags its excessive length without failing workspace validation.

## External Interactions
- Operator invokes sync.

## Business Rules & Constraints
- Sync is deterministic.

## System Acceptance Criteria
- [ ] Sync works.
- [ ] Sync logs status.
- [ ] Sync handles retries.
`,
      'utf8',
    );

    const make_lcomp = (
      id: string,
      role: 'interface' | 'controller' | 'storage',
      fns: string[],
      exchanges: string[],
    ) => `---
id: ${id}
type: logical_component
title: Component ${id}
status: draft
agreed_hash: null
component_role: ${role}
realizes:
  - sc_001
logical_functions:
${fns.map((f) => `  - ${f}`).join('\n')}
logical_interfaces:
  - port_${id}
${exchanges.length > 0 ? `exchanges_with:\n${exchanges.map((e) => `  - ${e}`).join('\n')}` : ''}
---

## Logical Responsibility & Boundary
Boundary.

## Allocated Logical Functions
Functions.

## Logical Exchanges & Domain Concepts
Exchanges.

## Design Rationale & Cohesion
Cohesion.
`;

    writeFileSync(
      join(root, '.specloom/03_logical_architecture/lcomp_001_iface.md'),
      make_lcomp('lcomp_001', 'interface', ['accept_sync'], ['lcomp_002']),
      'utf8',
    );
    // Asymmetric exchanges_with: lcomp_002 does NOT list lcomp_001 back
    writeFileSync(
      join(root, '.specloom/03_logical_architecture/lcomp_002_ctrl.md'),
      make_lcomp('lcomp_002', 'controller', ['process_sync'], []),
      'utf8',
    );
    writeFileSync(
      join(root, '.specloom/03_logical_architecture/lcomp_003_store.md'),
      make_lcomp('lcomp_003', 'storage', ['save_sync'], []),
      'utf8',
    );

    // Multi-role physical module realizes both interface (lcomp_001) and controller (lcomp_002)
    writeFileSync(
      join(root, '.specloom/04_physical_architecture/pcomp_001_app.md'),
      `---
id: pcomp_001
type: physical_component
title: App Module
status: draft
agreed_hash: null
pcomp_type: behavioral
component_role: controller
realizes:
  - lcomp_001
  - lcomp_002
code_paths:
  - src/app.ts
interfaces:
  - cli_sync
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
      join(root, '.specloom/04_physical_architecture/pcomp_002_db.md'),
      `---
id: pcomp_002
type: physical_component
title: DB Store
status: draft
agreed_hash: null
pcomp_type: behavioral
component_role: storage
realizes:
  - lcomp_003
code_paths:
  - src/db.ts
interfaces:
  - write_db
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

    writeFileSync(join(root, 'sync.test.ts'), 'export const ok = true;\n', 'utf8');

    // Dual-level chain: pcomp_001 legally connects to both operator (as interface) and pcomp_002 (as controller)
    const chain_path = join(root, '.specloom/05_functional_chains/fchain_001_sync.md');
    writeFileSync(
      chain_path,
      `---
id: fchain_001
type: functional_chain
title: Sync Flow
status: draft
agreed_hash: null
refinement_stage: physical_refined
realizes:
  - sc_001
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
physical_components:
  - pcomp_001
  - pcomp_002
test_paths:
  - sync.test.ts
---

## Flow Objective & Trigger
Runs sync.

## End-to-End Sequence

\`\`\`mermaid
sequenceDiagram
    %% level: logical
    participant operator
    participant lcomp_001
    participant lcomp_002
    participant lcomp_003
    operator->>lcomp_001: accept_sync
    lcomp_001->>lcomp_002: process_sync
    lcomp_002->>lcomp_003: undeclared_fn
\`\`\`

\`\`\`mermaid
sequenceDiagram
    %% level: physical
    participant operator
    participant pcomp_001
    participant pcomp_002
    operator->>pcomp_001: cli_sync
    pcomp_001->>pcomp_001: self_helper
    pcomp_001->>pcomp_002: write_db
\`\`\`

## Verification Criteria
- [ ] Sync starts cleanly.
- [ ] Sync validates inputs.
- [ ] Sync persists state.
`,
      'utf8',
    );

    writeFileSync(
      join(root, '.specloom/terms.yaml'),
      `banned:
  - policy
preferred:
  syncs: synchronizes
`,
      'utf8',
    );

    const report = validate_workspace(root, { lint: true });
    expect(report.ok).toBe(true);
    expect(report.errors).toEqual([]);

    const advisory_codes = new Set(report.advisories.map((a) => a.code));
    expect(advisory_codes.has('unknown_sequence_message')).toBe(true);
    // Self-call pcomp_001->>pcomp_001: self_helper must NOT trigger unknown_sequence_message
    expect(report.advisories.some((a) => a.message.includes('self_helper'))).toBe(false);
    expect(advisory_codes.has('asymmetric_exchanges_with')).toBe(true);
    expect(advisory_codes.has('undeclared_logical_exchange')).toBe(true);

    const lint_codes = new Set(report.lint_warnings.map((w) => w.code));
    expect(lint_codes.has('lint_criteria_count')).toBe(true);
    expect(lint_codes.has('lint_sentence_too_long')).toBe(true);
    expect(lint_codes.has('lint_banned_term')).toBe(true);
    expect(lint_codes.has('lint_preferred_term')).toBe(true);

    // Direct lint_workspace and MCP specloom_check with lint=true match
    expect(lint_workspace(root)).toEqual(report.lint_warnings);
    const mcp_res = execute_mcp_tool('specloom_check', { dir: root, lint: true });
    expect(mcp_res.is_error).toBe(false);
    expect(JSON.parse(mcp_res.text).lint_warnings).toEqual(report.lint_warnings);

    // Test dual-level refinement advisories (unlisted pcomp, unmapped logical edge, unrealized lcomp)
    writeFileSync(
      join(root, '.specloom/03_logical_architecture/lcomp_004_extra.md'),
      make_lcomp('lcomp_004', 'controller', ['extra_fn'], []),
      'utf8',
    );
    writeFileSync(
      chain_path,
      `---
id: fchain_001
type: functional_chain
title: Sync Flow
status: draft
agreed_hash: null
refinement_stage: physical_refined
realizes:
  - sc_001
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
  - lcomp_004
physical_components:
  - pcomp_001
test_paths:
  - sync.test.ts
---

## Flow Objective & Trigger
Runs sync.

## End-to-End Sequence

\`\`\`mermaid
sequenceDiagram
    %% level: logical
    participant lcomp_001
    participant lcomp_003
    lcomp_001->>lcomp_003: save_sync
\`\`\`

\`\`\`mermaid
sequenceDiagram
    %% level: physical
    participant operator
    participant pcomp_001
    participant pcomp_002
    operator->>pcomp_001: cli_sync
    pcomp_001->>pcomp_002: write_db
\`\`\`

## Verification Criteria
- [ ] Sync starts cleanly.
- [ ] Sync validates inputs.
- [ ] Sync persists state.
`,
      'utf8',
    );

    const ref_report = validate_workspace(root);
    const ref_adv_codes = new Set(ref_report.advisories.map((a) => a.code));
    expect(ref_adv_codes.has('unlisted_physical_component')).toBe(true);
    expect(ref_adv_codes.has('unrealized_logical_component')).toBe(true);
    // In logical block lcomp_001 (pcomp_001) -> lcomp_003 (pcomp_002) IS mapped by pcomp_001->pcomp_002,
    // wait: lcomp_001->lcomp_003 violates logical BCE too! Let's check BCE + unmapped_logical_edge cleanly:
    const ref_err_codes = new Set(ref_report.errors.map((e) => e.code));
    expect(ref_err_codes.has('bce_connectivity_violation')).toBe(true);

    // Now test second-block BCE violation + mixed_sequence_level explicitly
    writeFileSync(
      chain_path,
      `---
id: fchain_001
type: functional_chain
title: Sync Flow
status: draft
agreed_hash: null
refinement_stage: physical_refined
realizes:
  - sc_001
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
physical_components:
  - pcomp_001
  - pcomp_002
test_paths:
  - sync.test.ts
---

## Flow Objective & Trigger
Runs sync.

## End-to-End Sequence

\`\`\`mermaid
sequenceDiagram
    %% level: logical
    participant operator
    participant lcomp_001
    participant lcomp_002
    participant lcomp_003
    operator->>lcomp_001: accept_sync
    lcomp_001->>lcomp_002: process_sync
    lcomp_002->>lcomp_003: save_sync
\`\`\`

\`\`\`mermaid
sequenceDiagram
    %% level: physical
    participant operator
    participant pcomp_002
    participant lcomp_001
    operator->>pcomp_002: write_db
\`\`\`

## Verification Criteria
- [ ] Sync starts cleanly.
- [ ] Sync validates inputs.
- [ ] Sync persists state.
`,
      'utf8',
    );
    const multi_err_report = validate_workspace(root);
    const multi_err_codes = new Set(multi_err_report.errors.map((e) => e.code));
    expect(multi_err_codes.has('bce_connectivity_violation')).toBe(true);
    expect(multi_err_codes.has('mixed_sequence_level')).toBe(true);
    expect(multi_err_report.advisories.some((a) => a.code === 'unmapped_logical_edge')).toBe(true);
  });

  it('validates optional .specloom/progress.yaml without altering spec hashes and flags schema/reference/missing-file issues', () => {
    const root = make_temp_dir();
    init_workspace(root);
    expect(existsSync(join(root, 'schemas/progress.schema.json'))).toBe(true);

    const repo_root = resolve(process.cwd());
    const temp_ws = make_temp_dir();
    cpSync(join(repo_root, '.specloom'), join(temp_ws, '.specloom'), { recursive: true });
    cpSync(join(repo_root, 'schemas'), join(temp_ws, 'schemas'), { recursive: true });
    cpSync(join(repo_root, 'src'), join(temp_ws, 'src'), { recursive: true });
    cpSync(join(repo_root, 'tests'), join(temp_ws, 'tests'), { recursive: true });
    cpSync(join(repo_root, 'assets'), join(temp_ws, 'assets'), { recursive: true });
    cpSync(join(repo_root, 'skills'), join(temp_ws, 'skills'), { recursive: true });
    writeFileSync(join(temp_ws, 'package.json'), '{"name":"tmp"}\n', 'utf8');
    writeFileSync(join(temp_ws, 'tsconfig.json'), '{}\n', 'utf8');
    writeFileSync(join(temp_ws, 'vitest.config.ts'), 'export default {};\n', 'utf8');

    const progress_path = join(temp_ws, '.specloom', 'progress.yaml');
    rmSync(progress_path, { force: true });
    const baseline_drift = validate_workspace(temp_ws).drift_ids;
    writeFileSync(
      progress_path,
      `pcomp_003:
  state: implemented
  note: "Storage layer complete"
fchain_001:
  state: verified
`,
      'utf8',
    );
    const valid_report = validate_workspace(temp_ws);
    expect(valid_report.errors).toEqual([]);
    expect(valid_report.drift_ids).toEqual(baseline_drift);

    // Invalid schema entry triggers invalid_progress_file
    writeFileSync(progress_path, 'pcomp_003:\n  state: invalid_state\n', 'utf8');
    const bad_schema_report = validate_workspace(temp_ws);
    expect(bad_schema_report.errors.some((e) => e.code === 'invalid_progress_file')).toBe(true);

    // V-Model split: pcomp cannot use 'verified'; fchain cannot use 'implemented'; sc/lcomp rejected
    writeFileSync(progress_path, 'pcomp_003:\n  state: verified\n', 'utf8');
    const bad_pcomp_state = validate_workspace(temp_ws);
    expect(bad_pcomp_state.errors.some((e) => e.code === 'invalid_progress_file')).toBe(true);

    writeFileSync(progress_path, 'fchain_001:\n  state: implemented\n', 'utf8');
    const bad_fchain_state = validate_workspace(temp_ws);
    expect(bad_fchain_state.errors.some((e) => e.code === 'invalid_progress_file')).toBe(true);

    writeFileSync(progress_path, 'sc_001:\n  state: verified\n', 'utf8');
    const bad_sc_entry = validate_workspace(temp_ws);
    expect(
      bad_sc_entry.errors.some(
        (e) => e.code === 'invalid_progress_file' || e.code === 'broken_progress_reference',
      ),
    ).toBe(true);

    writeFileSync(progress_path, 'lcomp_001:\n  state: verified\n', 'utf8');
    const bad_lcomp_entry = validate_workspace(temp_ws);
    expect(
      bad_lcomp_entry.errors.some(
        (e) => e.code === 'invalid_progress_file' || e.code === 'broken_progress_reference',
      ),
    ).toBe(true);

    // Unknown or non-pcomp/fchain key triggers broken_progress_reference
    writeFileSync(progress_path, 'pcomp_999:\n  state: in_progress\n', 'utf8');
    const broken_ref_report = validate_workspace(temp_ws);
    expect(broken_ref_report.errors.some((e) => e.code === 'broken_progress_reference')).toBe(true);

    // Non-blocking progress_missing_files advisory when marked implemented/verified with missing files
    rmSync(join(temp_ws, 'src/storage/workspace_store.ts'));
    rmSync(join(temp_ws, 'tests/fchain_001_init_and_validate.test.ts'));
    writeFileSync(
      progress_path,
      `pcomp_003:
  state: implemented
fchain_001:
  state: verified
`,
      'utf8',
    );
    const missing_files_report = validate_workspace(temp_ws);
    expect(missing_files_report.ok).toBe(true);
    const missing_advs = missing_files_report.advisories.filter(
      (a) => a.code === 'progress_missing_files',
    );
    expect(missing_advs).toHaveLength(2);
  });

  it('scaffolds optional --harness adapters idempotently and auto-detects existing IDE folders', () => {
    const root = make_temp_dir();
    const first = init_workspace(root, { harness: ['claude', 'cursor', 'copilot'] });

    expect(first.copied_files).toContain('.claude/commands/specloom-draft.md');
    expect(first.copied_files).toContain('.claude/commands/specloom-slice.md');
    expect(first.copied_files).toContain('.claude/commands/specloom-impact.md');
    expect(first.copied_files).toContain('.cursor/rules/specloom.mdc');
    expect(first.copied_files).toContain('.cursor/commands/specloom-draft.md');
    expect(first.copied_files).toContain('.github/prompts/specloom-draft.prompt.md');

    const claude_cmd = join(root, '.claude/commands/specloom-draft.md');
    writeFileSync(claude_cmd, 'custom_claude_cmd', 'utf8');
    const second = init_workspace(root, { harness: ['claude', 'cursor', 'copilot'] });
    expect(second.skipped_files).toContain('.claude/commands/specloom-draft.md');
    expect(readFileSync(claude_cmd, 'utf8')).toBe('custom_claude_cmd');

    const auto_root = make_temp_dir();
    mkdirSync(join(auto_root, '.claude'), { recursive: true });
    const auto_res = init_workspace(auto_root);
    expect(auto_res.copied_files).toContain('.claude/commands/specloom-draft.md');
    expect(existsSync(join(auto_root, '.cursor/rules/specloom.mdc'))).toBe(false);
  });

  it('enforces JUnit XML test evidence in strict mode and via specloom_check MCP tool', () => {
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
  - operator
operational_activities:
  - run_demo
---

## Mission & Context
Context.

## Operational Outcome
Outcome.

## Operational Scenarios
1. Run demo.

## Mission Acceptance Checks
- [ ] One.
- [ ] Two.
- [ ] Three.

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
title: Demo SC
status: draft
agreed_hash: null
realizes:
  - oc_001
system_actors:
  - operator
system_functions:
  - run_demo
---

## System Purpose & Boundary
Purpose.

## External Interactions
Interactions.

## Business Rules & Constraints
Rules.

## System Acceptance Criteria
- [ ] One.
- [ ] Two.
- [ ] Three.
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
  - run_demo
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
title: GW Module
status: draft
agreed_hash: null
pcomp_type: behavioral
component_role: interface
realizes:
  - lcomp_001
code_paths:
  - src/gw.ts
interfaces:
  - run_demo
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
    writeFileSync(join(root, 'demo.test.ts'), 'export const ok = true;\n', 'utf8');
    writeFileSync(
      join(root, '.specloom/05_functional_chains/fchain_001_demo.md'),
      `---
id: fchain_001
type: functional_chain
title: Demo Chain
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
  - demo.test.ts
---

## Flow Objective & Trigger
Trigger.

## End-to-End Sequence

\`\`\`mermaid
sequenceDiagram
    participant operator
    participant pcomp_001
    operator->>pcomp_001: run_demo
\`\`\`

## Verification Criteria
- [ ] One.
- [ ] Two.
- [ ] Three.
`,
      'utf8',
    );

    const junit_pass = join(root, 'pass.xml');
    writeFileSync(
      junit_pass,
      '<testsuite name="demo.test.ts" tests="1"><testcase classname="demo.test.ts" name="works" file="demo.test.ts"/></testsuite>',
      'utf8',
    );
    const junit_fail = join(root, 'fail.xml');
    writeFileSync(
      junit_fail,
      '<testsuite name="demo.test.ts" tests="1" failures="1"><testcase classname="demo.test.ts" name="works" file="demo.test.ts"><failure message="boom"/></testcase></testsuite>',
      'utf8',
    );
    const junit_empty = join(root, 'empty.xml');
    writeFileSync(junit_empty, '<testsuite name="other.test.ts" tests="0"></testsuite>', 'utf8');

    const default_fail = execute_mcp_tool('specloom_check', {
      dir: root,
      strict: false,
      junit_path: junit_fail,
    });
    expect(default_fail.is_error, default_fail.text).toBe(false);
    const parsed_default_fail = JSON.parse(default_fail.text);
    expect(parsed_default_fail.advisories.some((a: { code: string }) => a.code === 'junit_failed')).toBe(
      true,
    );

    const strict_fail = execute_mcp_tool('specloom_check', {
      dir: root,
      strict: true,
      junit_path: junit_fail,
    });
    expect(strict_fail.is_error).toBe(true);

    const strict_empty = execute_mcp_tool('specloom_check', {
      dir: root,
      strict: true,
      junit_path: junit_empty,
    });
    expect(strict_empty.is_error).toBe(true);
    expect(JSON.parse(strict_empty.text).advisories.some((a: { code: string }) => a.code === 'junit_not_run')).toBe(
      true,
    );

    // Passing JUnit clears junit_failed / junit_not_run advisories
    const pass_res = execute_mcp_tool('specloom_check', {
      dir: root,
      strict: false,
      junit_path: junit_pass,
    });
    expect(pass_res.is_error, pass_res.text).toBe(false);
    const parsed_pass = JSON.parse(pass_res.text);
    expect(parsed_pass.junit_summary.passed_chains).toBe(1);
    expect(
      parsed_pass.advisories.some(
        (a: { code: string }) => a.code === 'junit_failed' || a.code === 'junit_not_run',
      ),
    ).toBe(false);

    // After handshaking, strict mode with passing JUnit succeeds
    execute_mcp_tool('specloom_handshake', { dir: root, all: true });
    const strict_pass = execute_mcp_tool('specloom_check', {
      dir: root,
      strict: true,
      junit_path: junit_pass,
    });
    expect(strict_pass.is_error, strict_pass.text).toBe(false);
  });
});
