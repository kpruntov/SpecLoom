# Agent Guidelines

<!-- specloom:start -->
## SpecLoom Specification & Delivery Workflow
- **Source of truth:** Arcadia specs live in `.specloom/` (`01_operational_capabilities` .. `05_functional_chains`), with optional `.specloom/overview.md` and `.specloom/progress.yaml`.
- **Inspect first:** Run `specloom status --progress` for topological build waves and load minimal slice context with `specloom context <id> --format md`.
- **Validate changes:** Run `specloom check` before finishing any code or spec task.
- **Human handshakes:** Never run `specloom handshake` without explicit human confirmation.
- **Progress tracking:** Update `.specloom/progress.yaml` directly for modules (`pcomp_*`: `not_started | in_progress | implemented`) and automated chain tests (`fchain_*`: `not_started | in_progress | verified`).
- **Native skills:** Use `.agents/skills/specloom_*/SKILL.md` when authoring phase artifacts or coordinating parallel workers.
<!-- specloom:end -->
