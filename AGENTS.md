# Agent Guidelines

<!-- specloom:start -->
## SpecLoom Specification & Delivery Workflow
- **Source of truth:** Arcadia specs live in `.specloom/` (`01_operational_capabilities` .. `05_functional_chains`), with optional `.specloom/overview.md` and `.specloom/progress.yaml`.
- **Inspect & slice first:** Run `specloom status --progress` for topological build waves and parallel-ready modules, then load minimal slice context with `specloom context <id> --format md` (check reported `~N tokens`).
- **Reverse code-to-spec impact:** Run `specloom impact --changed` (or `--files <paths...>`; add `--format md` for PR comments) before editing or merging to inspect affected specs.
- **Validate & verify:** Run `specloom check` before finishing any code or spec task (and `specloom check --lint` for STE prose and `>8000`-token slice budget advisories). Pass `--junit <path>` (standard JUnit XML from Vitest, pytest, Go, Rust, etc.) to `check --strict`, `status`, or `export` when test reports exist.
- **Human handshakes:** Never run `specloom handshake` without explicit human confirmation.
- **Decisions & progress:** Record settled `open_decisions` with `resolution` (and optional `resolved_at`) instead of deleting them. Update `.specloom/progress.yaml` directly for modules (`pcomp_*`: `not_started | in_progress | implemented`) and automated chain tests (`fchain_*`: `not_started | in_progress | verified`).
- **Native skills & adapters:** Use `.agents/skills/specloom_*/SKILL.md` when authoring phase artifacts or coordinating parallel workers. VS Code / GitHub Copilot can select `.github/agents/specloom.agent.md`, and `specloom init/upgrade --harness claude|cursor|copilot|all` adds thin slash-command wrappers.
<!-- specloom:end -->
