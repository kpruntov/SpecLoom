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
- **Stateless Context Rule:** Provide each worker a read-only `context_pack` via `specloom context <id> --format md` or `--format json`. Each pack reports `~N tokens`; keep slices under the `8000`-token budget (`specloom check --lint` flags `context_budget_exceeded`). Never share mutable lock files.
- **Writing Style (ASD-STE100):** Write all specification prose in Simplified Technical English (ASD-STE100): use short sentences (max 20 words for instructions, 25 words for descriptions), active voice, one idea per sentence, one approved term per concept, and zero ambiguous qualifiers.

## 3. Execution Procedure (Partition -> Dispatch -> Verify -> Merge)
1. **Verify Agreed Baseline:** Confirm target `pcomp_*` and `fchain_*` artifacts are handshaked (`status: agreed`) before dispatching code edits.
2. **Build Dependency Waves:** Run `specloom status --progress` to inspect topological `pcomp.depends_on` waves, file presence, and optional `.specloom/progress.yaml` state/notes so foundation components land first. Its **"Ready to Build in Parallel"** section prints copy-ready `specloom context <id> --format md` commands for unblocked modules.
3. **Slice Worker Context:** Run `specloom context <id> --format json` for each worker target. Include only the returned `context_pack`, owned `code_paths`, and `test_paths` in the worker brief.
4. **Execute in Isolation:** Run each worker in an isolated workspace or git worktree. Require every worker to write and pass unit tests for its slice before returning.
5. **Integrate & Verify:** Merge completed worker waves sequentially. Run `specloom impact --changed` to inspect reverse code-to-spec blast radius before merging. Run native tests covering each `fchain.test_paths`, pass `--junit <path>` to `specloom status` when JUnit XML results exist, run `specloom check`, and update `.specloom/progress.yaml`.

## 4. Progress Tracking Protocol (`.specloom/progress.yaml`)
- **`pcomp_*` (`not_started | in_progress | implemented`):** Update directly as modules are implemented. If a `pcomp_*` spec changes and code needs re-work, set it back to `in_progress` with a short `note` until updated.
- **`fchain_*` (`not_started | in_progress | verified`):** Mark `verified` only after automated tests in `test_paths` pass. Set back to `in_progress` with a `note` when executing modules or chain specs change and tests need re-running.
- **Shared spec changes:** Never run `specloom handshake` on a feature branch. Land shared `oc_*`/`sc_*`/`lcomp_*` updates through a small spec-first PR on `main`, handshake once there, and rebase active branches.
- **Progress merges:** Update `.specloom/progress.yaml` when merging completed stories to `main` (avoid transient `in_progress` commits across parallel branches) and run `specloom check` after rebasing.
