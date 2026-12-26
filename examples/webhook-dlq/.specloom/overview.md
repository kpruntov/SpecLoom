---
name: Webhook DLQ Engine
tagline: Signed outgoing webhook delivery with idempotency keys and dead-letter replay
---

## What It Is
Webhook DLQ Engine delivers signed HTTP webhook events reliably. It prevents duplicate sends using idempotency keys, retries transient failures with exponential backoff, and routes exhausted jobs to a dead-letter queue.

## Scope & Boundaries
- **In scope:** HMAC-SHA256 signing, idempotency deduplication, bounded exponential backoff, dead-letter queue storage, and guarded manual replay.
- **Out of scope:** Real TCP sockets, distributed queues, and persistent SQL databases.
