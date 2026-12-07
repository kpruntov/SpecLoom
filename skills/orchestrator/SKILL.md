---
name: orchestrator
description: Coordinate parallel worker agents safely over disjoint physical components and functional chain slices using SpecLoom context packs.
---

# Orchestrator Skill (Parallel Multi-Agent Execution)

## 1. Purpose
Guides a lead agent or human orchestrator to split implementation and testing across multiple concurrent worker agents without file conflicts, lock contention, or context drift.

## 2. Artifact Format & Rules
- **Ownership Unit:** Assign each parallel worker either one `physical_component` (`pcomp_*`) or one non-overlapping `functional_chain` (`fchain_*`) slice.
- **Disjoint File Rule:** Workers running in the same parallel wave MUST own strictly disjoint `pcomp.code_paths`.
- **Stateless Context Rule:** Provide each worker a read-only `context_pack` generated via `specloom context <id> --format json`. Never share mutable lock files.
- **Writing Style (ASD-STE100):** Write all specification prose in Simplified Technical English (ASD-STE100): use short sentences (max 20 words for instructions, 25 words for descriptions), active voice, one idea per sentence, one approved term per concept, and zero ambiguous qualifiers.

## 3. Execution Procedure (Partition -> Dispatch -> Verify -> Merge)
1. **Verify Agreed Baseline:** Confirm target `pcomp_*` and `fchain_*` artifacts are handshaked (`status: agreed`) before dispatching code edits.
2. **Build Dependency Waves:** Run `specloom status --progress` to inspect topological `pcomp.depends_on` waves, file presence, and optional `.specloom/progress.yaml` state/notes so foundation components (`storage`, shared `domain` types) land before dependent `controller` and `interface` waves.
3. **Slice Worker Context:** Run `specloom context <id> --format json` for each worker target. Include only the returned `context_pack`, owned `code_paths`, and `test_paths` in the worker brief.
4. **Execute in Isolation:** Run each worker in an isolated workspace or git worktree. Require every worker to write and pass unit tests for its slice before returning.
5. **Integrate & Verify:** Merge completed worker waves sequentially. Run native tests covering each `fchain.test_paths`, run `specloom check` to confirm zero broken references or unrecorded drift, and update `.specloom/progress.yaml` with coarse `state` (`in_progress`, `implemented`, `verified`) and an optional 1-line `note` so multi-session plans resume cleanly without modifying agreed spec files.
