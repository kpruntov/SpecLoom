---
id: oc_003
type: operational_capability
title: Deliver and Verify End-to-End Capability Slices During Development
status: agreed
agreed_hash: e86ac1bac377501484e33c8482d7882a93542bb37938140c22480816e7bbd469
operational_actors:
  - product_owner
  - system_architect
  - developer
  - ai_coding_agent
operational_activities:
  - trace_end_to_end_capability_flow
  - implement_vertical_slice
  - verify_slice_through_automated_testing
tags:
  - delivery
  - verification
  - vertical_slice
---

## Mission & Context
Static task backlogs and separate post-implementation verification ceremonies create drift between architecture, code, and real behavior. Teams need end-to-end capability flows that validate architectural logic early on large projects, refine cleanly once physical structure is decided, and embed automated verification directly into development—rolling up concrete test evidence toward each operational mission's acceptance checks.

## Operational Outcome
Each agreed end-to-end capability flow serves as an executable vertical slice whose verification criteria are proven continuously through automated tests during development, providing rolled-up proof for human mission acceptance without a separate post-hoc verification phase.

## Operational Scenarios
1. System architect sketches draft end-to-end flows over logical boundaries to expose missing steps or coupling errors early.
2. Once physical boundaries are established, flows are refined with concrete interactions, black-box expectations, and explicit verification criteria.
3. Developer and AI coding agent implement the vertical slice and write or run automated tests covering its criteria during development.
4. Passing automated verification rolls up readiness to the parent capabilities so the product owner can witness and accept the mission.

## Mission Acceptance Checks
- [ ] Each delivered vertical slice includes explicit verification criteria proven by automated tests run during development rather than a separate manual verification phase.
- [ ] Draft flows over logical boundaries catch missing interactions or misallocated responsibilities before physical implementation begins.
- [ ] Product owner can inspect rolled-up slice verification status alongside each capability's mission acceptance checks to confirm the software serves the intended goal.

## Operational Constraints & Risks
- Pre-cutting large static task lists creates rigid overhead when coding agents already decompose granular implementation steps dynamically.
- Deferring verification until after all coding hides integration defects and encourages superficial manual sign-offs.
- Large projects catch logical design mistakes much cheaper at the logical flow stage than after physical implementation.
