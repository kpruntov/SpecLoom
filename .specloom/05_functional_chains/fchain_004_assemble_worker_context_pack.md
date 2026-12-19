---
id: fchain_004
type: functional_chain
title: Assemble Self-Contained Worker Context Pack
status: agreed
agreed_hash: 411f0989c55497178936dab12387f3cb77db01d9cb3a94cefd37898eee371ee4
refinement_stage: physical_refined
realizes:
  - sc_004
  - sc_006
logical_components:
  - lcomp_001
  - lcomp_002
  - lcomp_003
  - lcomp_004
  - lcomp_005
physical_components:
  - pcomp_002
  - pcomp_003
  - pcomp_004
  - pcomp_005
  - pcomp_006
test_paths:
  - tests/fchain_004_context_pack.test.ts
tags:
  - context_pack
  - orchestration
  - ai_steering
---

## Flow Objective & Trigger
Runs when an orchestrator or coding agent requests context for a target artifact. Extracts the bounded upstream and component subgraph and renders a compact `context_pack`.

## End-to-End Sequence

```mermaid
sequenceDiagram
    participant ai_orchestrator
    participant pcomp_002 as pcomp_002_mcp_server
    participant pcomp_006 as pcomp_006_context_controller
    participant pcomp_005 as pcomp_005_graph_controller
    participant pcomp_004 as pcomp_004_validation_controller
    participant pcomp_003 as pcomp_003_workspace_store
    ai_orchestrator->>pcomp_002: specloom_context
    pcomp_002->>pcomp_006: assemble_context_pack
    pcomp_006->>pcomp_005: build_trace_graph
    pcomp_005->>pcomp_004: parse_all_artifacts
    pcomp_004->>pcomp_003: read_spec_files
    pcomp_003-->>pcomp_004: raw_spec_files
    pcomp_004-->>pcomp_005: parsed_artifacts
    pcomp_005-->>pcomp_006: trace_graph
    pcomp_006->>pcomp_006: slice_target_and_contracts
    pcomp_006-->>pcomp_002: context_pack_payload
    pcomp_002-->>ai_orchestrator: compact_context_pack_json
```

## Verification Criteria
- [ ] Calling `assemble_context_pack` for a `fchain_*` includes its participating components, parent `sc_*` and `oc_*`, and mapped `code_paths` and `test_paths`.
- [ ] Targeting a `physical_component` attaches referencing functional chains' `test_paths` and `## Verification Criteria`, `slice` scopes to one chain, and optional `.specloom/progress.yaml` `state` and `note` attach to target and dependencies.
- [ ] Unrelated capabilities and components outside the target slice stay excluded from the returned `context_pack`.
- [ ] Both JSON output and `render_context_pack_markdown` output remain deterministic across repeated calls.
- [ ] Context assembly performs zero disk writes so concurrent worker agents never contend on locks.
- [ ] Returned context packs include approximate `estimated_tokens`, and `lint_workspace` emits non-blocking `context_budget_exceeded` warnings when a slice exceeds threshold.
