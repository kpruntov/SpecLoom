# Example: AI Agent Tool-Call & Budget Firewall

A tiny (~185-line, pure TypeScript, zero-DB) SpecLoom example showing how five Arcadia phases map straight to clean code and tests.

## Structure
- `.specloom/` — 11 specification files (`oc_001`, `sc_001..002`, `lcomp_001..003`, `pcomp_001..003`, `fchain_001..002`) plus `overview.md` and `progress.yaml`.
- `src/` — `gateway.ts` (interface), `policy_engine.ts` (controller), `session_store.ts` (storage).
- `tests/` — 2 Vitest suites (`fchain_001_tool_policy.test.ts`, `fchain_002_budget_cap.test.ts`, 7 tests).

## Run From Repo Root
```bash
npx vitest run --root examples/agent-firewall --reporter=junit --outputFile=../../.tmp/junit-agent-firewall.xml
node dist/interfaces/cli.js --dir examples/agent-firewall check --lint --junit ../../.tmp/junit-agent-firewall.xml
node dist/interfaces/cli.js --dir examples/agent-firewall export --format html --junit ../../.tmp/junit-agent-firewall.xml
```
