---
id: sc_002
type: system_capability
title: Record Human Handshakes and Detect Delta Specification Drift
status: agreed
agreed_hash: c568451d64631901c403eeff4ae63055df0c75cc11a254dcff218678a7668bb6
realizes:
  - oc_001
  - oc_002
system_actors:
  - human_operator
  - ai_coding_agent
  - ci_runner
system_functions:
  - compute_canonical_artifact_hash
  - preview_handshake_targets
  - record_artifact_handshake
  - detect_modified_artifacts
  - detect_stale_agreed_children
  - render_delta_status_summary
quality_attributes:
  - deterministic_hashing
  - low_review_overhead
constraints:
  - human_triggered_handshake
  - canonical_hash_excludes_status_fields
  - exact_phase_matching_for_handshake
tags:
  - handshake
  - drift_detection
  - governance
---

## System Purpose & Boundary
Manages agreement state across specification baselines by recording deterministic SHA-256 handshakes on human sign-off and automatically flagging post-agreement edits so teams review only changed deltas.

## External Interactions
- Operator triggers a handshake by specific artifact ID or by `--phase`. `handshake --phase` accepts exact phase identifiers (folder name, artifact type, or short alias `oc`, `sc`, `lcomp`, `pcomp`, `fchain`), supports `--dry-run`, and prompts for CLI confirmation when matching multiple artifacts unless `--yes` is set.
- Operator, AI agent, or CI runner checks workspace status; the system compares current canonical hashes against stored `agreed_hash` values, reports untouched `agreed`, new `draft`, and drifted `modified` artifacts, and lists agreed downstream children whose upstream parent is `modified`.

## Business Rules & Constraints
- Canonical hashing normalizes line endings and excludes `status` and `agreed_hash` fields so recording a handshake never invalidates its own hash.
- Handshake recording is reserved for explicit human sign-off; agents may propose and check drift but must not self-approve baselines unless explicitly instructed.
- `handshake --phase` rejects arbitrary substring matches and requires an exact folder name, artifact type, or short alias.
- Modifying one agreed artifact marks only that item as `modified` while flagging its agreed downstream children as stale in `status`.

## System Acceptance Criteria
- [ ] Handshaking a draft artifact records its deterministic SHA-256 `agreed_hash` and sets `status: agreed` without changing body content.
- [ ] Editing an agreed artifact classifies it as `modified` automatically and reports its agreed downstream children as stale in `status`.
- [ ] Re-handshaking a modified artifact updates `agreed_hash` and restores `status: agreed` without touching unrelated artifacts.
- [ ] Running `handshake` with `--dry-run` previews target IDs without writing files, and invalid `--phase` values fail with valid options listed.
- [ ] Status summaries distinguish `draft`, `agreed`, and `modified` counts per Arcadia phase alongside stale downstream children.
