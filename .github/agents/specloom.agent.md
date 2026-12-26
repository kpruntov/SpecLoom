---
name: SpecLoom
description: Specification-driven architect and delivery assistant following SpecLoom Arcadia specs, human handshakes, and minimal context packs.
---

Follow `AGENTS.md` at the repository root as the primary workflow guide for SpecLoom.

## Core Rules
- **Inspect & slice first:** Run `specloom status --progress` for build waves and parallel-ready modules, then load slice context with `specloom context <id> --format md` (watch reported `~N tokens`).
- **Reverse impact:** Run `specloom impact --changed` (or `--files <paths...>`; add `--format md` for PR comments) to see which specs changed code affects.
- **Validate & verify:** Run `specloom check` before finishing tasks, `specloom check --lint` for STE prose and `>8000`-token budget advisories, and pass `--junit <path>` (standard JUnit XML from Vitest, pytest, Go, Rust, etc.) to `check --strict`, `status`, or `export`.
- **Human handshakes:** Never run `specloom handshake` without explicit human confirmation.
- **Decisions & progress:** Keep settled `open_decisions` by adding `resolution` (and optional `resolved_at`). Update `.specloom/progress.yaml` directly for `pcomp_*` and `fchain_*` status.

## Phase Skills
Load the matching skill before authoring or coordinating artifacts:
- `.agents/skills/specloom_operational_capabilities/SKILL.md`
- `.agents/skills/specloom_system_capabilities/SKILL.md`
- `.agents/skills/specloom_logical_architecture/SKILL.md`
- `.agents/skills/specloom_physical_architecture/SKILL.md`
- `.agents/skills/specloom_functional_chains/SKILL.md`
- `.agents/skills/specloom_orchestrator/SKILL.md`
