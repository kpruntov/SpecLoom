# Example: Webhook Delivery Engine With Idempotency & DLQ

A tiny (~215-line, pure TypeScript, zero-DB) SpecLoom example showing signed webhook delivery, idempotency deduplication, exponential backoff retries, and dead-letter queue replay.

## Structure
- `.specloom/` — 11 specification files (`oc_001`, `sc_001..002`, `lcomp_001..003`, `pcomp_001..003`, `fchain_001..002`) plus `overview.md` and `progress.yaml`.
- `src/` — `gateway.ts` (interface), `orchestrator.ts` (controller, `node:crypto`), `store.ts` (storage).
- `tests/` — 2 Vitest suites (`fchain_001_delivery.test.ts`, `fchain_002_retry_dlq.test.ts`, 7 tests).

## Run From Repo Root
```bash
npx vitest run --root examples/webhook-dlq --reporter=junit --outputFile=../../.tmp/junit-webhook-dlq.xml
node dist/interfaces/cli.js --dir examples/webhook-dlq check --lint --junit ../../.tmp/junit-webhook-dlq.xml
node dist/interfaces/cli.js --dir examples/webhook-dlq export --format html --junit ../../.tmp/junit-webhook-dlq.xml
```
