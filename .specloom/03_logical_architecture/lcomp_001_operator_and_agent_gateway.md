---
id: lcomp_001
type: logical_component
title: Operator and Agent Gateway
status: agreed
agreed_hash: 7870e60d705164e6aba76962ab6f29aa7e8488f969a597aee18c4a1c4110f26f
component_role: interface
realizes:
  - sc_006
  - sc_009
logical_functions:
  - parse_command_or_tool_request
  - dispatch_to_engine_controllers
  - format_structured_or_human_output
  - serve_packaged_skill_assets
logical_interfaces:
  - command_request_port
  - tool_invocation_port
  - skill_asset_port
exchanges_with:
  - lcomp_003
  - lcomp_004
  - lcomp_005
  - lcomp_006
  - lcomp_007
tags:
  - interface
  - gateway
  - harness
---

## Logical Responsibility & Boundary
Acts as the single external boundary translating operator commands, automated pipeline invocations, and AI tool calls into uniform controller operations without owning domain logic or persistence.

## Allocated Logical Functions
- `parse_command_or_tool_request`: Normalizes arguments, artifact identifiers, and output mode options.
- `dispatch_to_engine_controllers`: Routes validated requests to the corresponding controller interface.
- `format_structured_or_human_output`: Renders deterministic machine-readable or human-readable summaries and exit statuses.
- `serve_packaged_skill_assets`: Exposes bundled schema definitions and portable phase guidance to consumers.

## Logical Exchanges & Domain Concepts
Exposes `command_request_port`, `tool_invocation_port`, and `skill_asset_port` to external actors; exchanges normalized request payloads and structured result DTOs with controllers `lcomp_003` through `lcomp_007`.

## Design Rationale & Cohesion
Keeping external protocol adaptation separate from core specification logic guarantees identical behavior across interactive operators, automated runners, and AI agent tools.
