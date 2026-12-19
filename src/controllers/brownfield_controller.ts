import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type component_role_type, type onboard_result } from '../domain/types.js';
import { scan_repo_paths, write_spec_file } from '../storage/workspace_store.js';
import { init_workspace, parse_all_artifacts } from './validation_controller.js';

function to_snake_slug(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return 'slice';
  return /^[a-z]/.test(cleaned) ? cleaned : `slice_${cleaned}`;
}

function next_id(existing_ids: string[], prefix: string): string {
  let max_num = 0;
  const regex = new RegExp(`^${prefix}_([0-9]{3})$`);
  for (const id of existing_ids) {
    const match = id.match(regex);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > max_num) max_num = parsed;
    }
  }
  return `${prefix}_${String(max_num + 1).padStart(3, '0')}`;
}

function is_test_path(rel_path: string): boolean {
  return (
    rel_path.startsWith('tests/') ||
    rel_path.startsWith('test/') ||
    rel_path.includes('.test.') ||
    rel_path.includes('.spec.')
  );
}

function detect_runtime_stack(workspace_root: string, code_paths: string[]): string[] {
  const stack = new Set<string>();
  const pkg_path = join(workspace_root, 'package.json');
  if (existsSync(pkg_path)) {
    stack.add('nodejs');
    try {
      const pkg = JSON.parse(readFileSync(pkg_path, 'utf8')) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const deps = new Set([
        ...Object.keys(pkg.dependencies ?? {}),
        ...Object.keys(pkg.devDependencies ?? {}),
      ]);
      if (deps.has('typescript')) stack.add('typescript');
      if (deps.has('vitest')) stack.add('vitest');
      if (deps.has('jest')) stack.add('jest');
      if (deps.has('react')) stack.add('react');
      if (deps.has('next')) stack.add('nextjs');
      if (deps.has('express')) stack.add('express');
      if (deps.has('fastify')) stack.add('fastify');
    } catch {
      // Ignore malformed package.json during heuristic detection
    }
  }
  const pyproject_path = join(workspace_root, 'pyproject.toml');
  if (existsSync(pyproject_path)) {
    stack.add('python');
    try {
      const text = readFileSync(pyproject_path, 'utf8');
      if (/fastapi/i.test(text)) stack.add('fastapi');
      if (/django/i.test(text)) stack.add('django');
      if (/pytest/i.test(text)) stack.add('pytest');
    } catch {
      // Ignore unreadable pyproject.toml
    }
  } else if (existsSync(join(workspace_root, 'requirements.txt'))) {
    stack.add('python');
  }
  if (existsSync(join(workspace_root, 'go.mod'))) stack.add('go');
  if (existsSync(join(workspace_root, 'Cargo.toml'))) stack.add('rust');
  if (
    existsSync(join(workspace_root, 'pom.xml')) ||
    existsSync(join(workspace_root, 'build.gradle')) ||
    existsSync(join(workspace_root, 'build.gradle.kts'))
  ) {
    stack.add('java');
  }

  if (stack.size === 0) {
    for (const cp of code_paths) {
      if (/\.(ts|tsx)$/i.test(cp)) stack.add('typescript');
      else if (/\.(js|jsx|mjs|cjs)$/i.test(cp)) stack.add('javascript');
      else if (/\.py$/i.test(cp)) stack.add('python');
      else if (/\.go$/i.test(cp)) stack.add('go');
      else if (/\.rs$/i.test(cp)) stack.add('rust');
      else if (/\.java$/i.test(cp)) stack.add('java');
    }
  }
  return [...stack].sort();
}

function infer_component_role(code_paths: string[]): component_role_type {
  if (code_paths.length === 0) return 'controller';
  const matches_storage = code_paths.every((cp) =>
    /(?:^|\/)(?:storage|store|db|database|repositories|repository|models|migrations)(?:\/|$)/i.test(cp),
  );
  if (matches_storage) return 'storage';
  const matches_interface = code_paths.every((cp) =>
    /(?:^|\/)(?:interfaces|interface|api|routes|cli|handlers|mcp|controllers\/http|views)(?:\/|$)/i.test(cp),
  );
  if (matches_interface) return 'interface';
  return 'controller';
}

/**
 * Inspects targeted source/test paths in an existing repository and scaffolds a draft
 * five-phase slice without modifying any application source files.
 */
export function onboard_target_slice(
  workspace_root: string,
  target_paths: string[],
  slice_name: string,
): onboard_result {
  init_workspace(workspace_root);

  const discovered = scan_repo_paths(workspace_root, target_paths);
  const discovered_test_paths = discovered.filter(is_test_path);
  const discovered_code_paths = discovered.filter((p) => !is_test_path(p));

  const slug = to_snake_slug(slice_name);
  const existing = parse_all_artifacts(workspace_root).map((a) => a.id);

  const oc_id = next_id(existing, 'oc');
  const sc_id = next_id(existing, 'sc');
  const lcomp_id = next_id(existing, 'lcomp');
  const pcomp_id = next_id(existing, 'pcomp');
  const fchain_id = next_id(existing, 'fchain');

  const safe_code_paths =
    discovered_code_paths.length > 0 ? discovered_code_paths : [`src/${slug}/`];
  const detected_runtime_stack = detect_runtime_stack(workspace_root, discovered_code_paths);
  const inferred_role = infer_component_role(discovered_code_paths);

  const oc_rel = `.specloom/01_operational_capabilities/${oc_id}_${slug}.md`;
  const sc_rel = `.specloom/02_system_capabilities/${sc_id}_${slug}.md`;
  const lcomp_rel = `.specloom/03_logical_architecture/${lcomp_id}_${slug}.md`;
  const pcomp_rel = `.specloom/04_physical_architecture/${pcomp_id}_${slug}.md`;
  const fchain_rel = `.specloom/05_functional_chains/${fchain_id}_${slug}.md`;

  const title_label = slice_name.trim() || slug;

  write_spec_file(
    join(workspace_root, oc_rel),
    `---
id: ${oc_id}
type: operational_capability
title: Support ${title_label} Operational Slice
status: draft
agreed_hash: null
operational_actors:
  - developer
  - ai_coding_agent
operational_activities:
  - maintain_${slug}
tags:
  - brownfield
  - ${slug}
---

## Mission & Context
Incremental operational baseline seeded from existing repository paths for ${title_label}.

## Operational Outcome
Changes inside ${title_label} stay aligned with agreed boundaries and automated tests.

## Operational Scenarios
1. Team reviews and refines this drafted operational capability.
2. Team records a human handshake before modifying the slice.

## Mission Acceptance Checks
- [ ] Human owner confirms the mission scope for ${title_label}.
- [ ] Downstream system behavior matches stakeholder expectations.
- [ ] Automated tests verify the active slice after changes.

## Operational Constraints & Risks
- Untouched legacy modules remain outside this baseline until needed.
`,
  );

  write_spec_file(
    join(workspace_root, sc_rel),
    `---
id: ${sc_id}
type: system_capability
title: Provide ${title_label} System Behavior
status: draft
agreed_hash: null
realizes:
  - ${oc_id}
system_actors:
  - human_operator
system_functions:
  - execute_${slug}
tags:
  - brownfield
  - ${slug}
---

## System Purpose & Boundary
Captures the external boundary behavior for the ${title_label} slice.

## External Interactions
- Operator or caller invokes ${title_label} behavior and receives expected outputs.

## Business Rules & Constraints
- Refine rules and quality attributes for ${title_label} during human review.

## System Acceptance Criteria
- [ ] External inputs and outputs for ${title_label} are reviewed and confirmed.
- [ ] Error handling and edge cases are documented.
- [ ] Automated tests cover primary behavior of ${title_label}.
`,
  );

  write_spec_file(
    join(workspace_root, lcomp_rel),
    `---
id: ${lcomp_id}
type: logical_component
title: ${title_label} Logical Component
status: draft
agreed_hash: null
component_role: ${inferred_role}
realizes:
  - ${sc_id}
logical_functions:
  - handle_${slug}
logical_interfaces:
  - ${slug}_port
tags:
  - brownfield
  - ${slug}
---

## Logical Responsibility & Boundary
Owns core domain logic for the ${title_label} slice.

## Allocated Logical Functions
- \`handle_${slug}\`: Coordinates operations within ${title_label}.

## Logical Exchanges & Domain Concepts
Exposes \`${slug}_port\` to interface adapters.

## Design Rationale & Cohesion
Isolates ${title_label} domain rules from surrounding legacy modules.
`,
  );

  const code_paths_yaml = safe_code_paths.map((p) => `  - ${p}`).join('\n');
  const runtime_stack_yaml =
    detected_runtime_stack.length > 0
      ? `\nruntime_stack:\n${detected_runtime_stack.map((s) => `  - ${s}`).join('\n')}`
      : '';
  write_spec_file(
    join(workspace_root, pcomp_rel),
    `---
id: ${pcomp_id}
type: physical_component
title: ${title_label} Physical Module
status: draft
agreed_hash: null
pcomp_type: behavioral
component_role: ${inferred_role}
realizes:
  - ${lcomp_id}${runtime_stack_yaml}
code_paths:
${code_paths_yaml}
interfaces:
  - ${slug}_entrypoint
tags:
  - brownfield
  - ${slug}
---

## Physical Boundary & Runtime
Maps the ${title_label} slice to its discovered repository files.

## Concrete Interfaces & Contracts
Exposes \`${slug}_entrypoint\` across the discovered modules.

## Key Technical Decisions
Seeded incrementally from existing files without altering source code.

## Deployment & Code Mapping
Owns: ${safe_code_paths.join(', ')}.
`,
  );

  const test_paths_yaml =
    discovered_test_paths.length > 0
      ? `\ntest_paths:\n${discovered_test_paths.map((p) => `  - ${p}`).join('\n')}`
      : '';
  write_spec_file(
    join(workspace_root, fchain_rel),
    `---
id: ${fchain_id}
type: functional_chain
title: Execute ${title_label} Slice Flow
status: draft
agreed_hash: null
refinement_stage: logical_draft
realizes:
  - ${sc_id}
logical_components:
  - ${lcomp_id}
physical_components:
  - ${pcomp_id}${test_paths_yaml}
tags:
  - brownfield
  - ${slug}
---

## Flow Objective & Trigger
Executes the ${title_label} slice end-to-end and links discovered test coverage.

## End-to-End Sequence

\`\`\`mermaid
sequenceDiagram
    participant human_operator
    participant ${pcomp_id}
    Note over human_operator,${pcomp_id}: Refine concrete interface and controller steps during review
\`\`\`

## Verification Criteria
- [ ] Primary happy-path behavior of ${title_label} passes automated tests.
- [ ] Error handling paths for ${title_label} behave deterministically.
- [ ] Discovered code and test paths remain accurate after changes.
`,
  );

  return {
    slice_name: slug,
    created_files: [oc_rel, sc_rel, lcomp_rel, pcomp_rel, fchain_rel],
    discovered_code_paths,
    discovered_test_paths,
    ...(detected_runtime_stack.length > 0 ? { detected_runtime_stack } : {}),
    inferred_role,
  };
}
