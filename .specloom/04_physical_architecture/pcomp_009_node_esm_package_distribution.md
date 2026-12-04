---
id: pcomp_009
type: physical_component
title: Node ESM npx Package Distribution
status: agreed
agreed_hash: ae0cd2661e26879823858e17c3ba9f571736afb76abcebd486b672751fb91779
pcomp_type: node
component_role: deployment
hosts:
  - pcomp_001
  - pcomp_002
  - pcomp_003
  - pcomp_004
  - pcomp_005
  - pcomp_006
  - pcomp_007
  - pcomp_008
runtime_stack:
  - node_esm_20
  - typescript_5
  - vitest
  - npm_package_v6
code_paths:
  - package.json
  - tsconfig.json
  - vitest.config.ts
  - schemas/
  - skills/
  - assets/
interfaces:
  - bin_specloom
  - bin_loom
  - bin_specloom_mcp
  - bin_loom_server
tags:
  - packaging
  - distribution
  - npx
---

## Physical Boundary & Runtime
Defines the Node.js `>=20` pure ESM npm package and build configuration hosting all eight behavioral components for `npx` and `npm` delivery.

## Concrete Interfaces & Contracts
Publishes CLI binaries (`specloom`, `loom`) and MCP server binaries (`specloom-mcp`, `loom-server`) on the `6.0.0` semver line.

## Key Technical Decisions
Uses pure JavaScript runtime dependencies (`yaml`, `ajv`, `commander`, `@modelcontextprotocol/sdk`) with zero native addons. Restricts `"files"` to `dist`, `schemas`, `skills`, `assets`, `docs`, `LICENSE`, and `README.md`, bundling `assets/specviz/template.html` and offline `marked`/`mermaid` vendor assets.

## Deployment & Code Mapping
Owns `package.json`, `tsconfig.json`, `vitest.config.ts`, `schemas/`, `skills/`, and `assets/`. Excludes `specloom_v1/` and repository-local `.specloom/` from published tarballs.
