---
id: sc_002
type: system_capability
title: Record Human Handshakes and Detect Delta Specification Drift
status: agreed
agreed_hash: 6e6f03c8029895125dc15a100dcb56c0a2a6a67d0eb429ae4831b4891b40e8c2
realizes:
  - oc_001
  - oc_002
system_actors:
  - human_operator
  - ai_coding_agent
  - ci_runner
system_functions:
  - compute_canonical_artifact_hash
  - record_artifact_handshake
  - detect_modified_artifacts
  - render_delta_status_summary
quality_attributes:
  - deterministic_hashing
  - low_review_overhead
constraints:
  - human_triggered_handshake
  - canonical_hash_excludes_status_fields
tags:
  - handshake
  - drift_detection
  - governance
---

## System Purpose & Boundary
Manages agreement state across specification baselines by recording deterministic SHA-256 handshakes on human sign-off and automatically flagging post-agreement edits so teams review only changed deltas.

## External Interactions
- Operator triggers a handshake by specific artifact ID or by phase; the system transitions eligible `draft` or `modified` artifacts to `agreed` and records their canonical `agreed_hash`.
- Operator, AI agent, or CI runner checks workspace status; the system compares current canonical hashes against stored `agreed_hash` values and reports untouched `agreed`, new `draft`, and drifted `modified` artifacts.

## Business Rules & Constraints
- Canonical hashing normalizes line endings and excludes `status` and `agreed_hash` fields so recording a handshake never invalidates its own hash.
- Handshake recording is reserved for explicit human sign-off; agents may propose and check drift but must not self-approve baselines unless explicitly instructed.
- Modifying one agreed artifact marks only that item as `modified` while leaving unrelated agreed artifacts intact.

## System Acceptance Criteria
- [ ] Handshaking a draft artifact records its deterministic SHA-256 `agreed_hash` and sets `status: agreed` without changing body content.
- [ ] Editing an agreed artifact causes subsequent status and check outputs to classify it as `modified` automatically.
- [ ] Re-handshaking the modified artifact updates `agreed_hash` and restores `status: agreed` without touching unrelated artifacts.
- [ ] Status summaries clearly distinguish `draft`, `agreed`, and `modified` counts per Arcadia phase.
