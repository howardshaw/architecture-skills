# Node concurrency, cancellation and persistence

![Async task ownership](../assets/diagrams/concurrency.svg)

## Execution model
Node async I/O is concurrent, not CPU parallelism. The event loop must not be blocked by synchronous FS/crypto/large JSON or CPU-heavy loops. Use worker_threads or separate workers for CPU-bound work, with bounded job queues and cancellation policy. Reuse network clients/pools; tune limits and backpressure. Avoid `array.forEach(async ...)`; await work, or use a supervised bounded worker pool. `Promise.all` fails fast but does not cancel siblings. `Promise.allSettled` waits for completion; don't ignore rejected results. Limit concurrency before allocating huge task sets. Never use an untracked fire-and-forget promise for durable work.

## Cancellation and deadlines
Pass `AbortSignal` through use cases and adapters for operations that support it. Use a request-scoped controller linked to shutdown and a deadline (`AbortSignal.timeout`, `AbortSignal.any` on supported Node versions); remove listeners and timers when done. Check signal before admission and after awaits when stale work must not publish results. Some drivers don't support cancellation: document behavior and bound with driver-level statement/request timeout; do not pretend Promise.race cancels the query. A timeout or abort during commit means outcome may be unknown. Never blindly retry a potentially committed write.

```ts
// Illustrative: request budget on supported Node versions.
const signal = AbortSignal.any([requestSignal, shutdownSignal, AbortSignal.timeout(5000)]);
await useCase.execute(command, signal);
```

Centralize admission and resource ownership. On SIGTERM: mark unready/stop ingress, stop fetching jobs, cancel or drain in-flight requests based on policy, persist recoverable checkpoints, await owned tasks with deadline, close DB/Redis/HTTP resources. Use real queue for durable jobs, not process-local timeout callbacks. No indefinite shutdown. Use monotonic time for elapsed deadlines, injectable clocks for behavior tests.

## Transactions and consistency
Application owns unit-of-work intent; adapter opens/commits/rolls back concrete transaction, exposes transaction-scoped port(s) or an atomic domain command. Do not put Prisma TransactionClient/pg PoolClient in core or commit implicitly inside individual repositories. In a pool-backed PostgreSQL transaction, use one connection for its lifetime. Do not parallelize operations on one transaction unless explicitly supported and meaningful. Avoid holding locks across external API/LLM calls. Use parameterized SQL and database constraints for unique/invariant enforcement, row locks or CAS for concurrency control. Avoid read-modify-write from JS unless protected.

For profile sync: `INSERT ... ON CONFLICT DO UPDATE` increments version only when revision changes; use null-safe comparison; define whether verification/status updates affect revision/timestamp. Same revision is idempotent under the stated contract. Stale revisions require monotonic source sequence or expected version; hash revision is not a clock. Test actual DB semantics. Retry complete transaction on known retryable SQLSTATE (e.g. serialization/deadlock) with bounded budget if operation is safe. Unknown commit outcome requires reconciliation or idempotency key.

External side effects: transaction + outbox if reliable publication is required; idempotent consumers, operation IDs, DLQ and replay, tenant scoping. Redis locks are leases: include fencing token if stale holder can mutate shared state. At-least-once delivery is not exactly once. Acknowledge only after durable completion or durable handoff. Use queue visibility/lease renewal and stop stale writes. Record failure classification, queue delay, execution and retries. Don't add distributed coordination to a simple single-process feature without reason.

## Verify
Force interleavings with controllable promises/barriers, not arbitrary sleep. Test bounded concurrency, rejection of sibling task, abort before/during work, disconnect, timeout, double delivery, rollback, CAS conflict, pool saturation, crash/restart and graceful shutdown. Use real Postgres/Redis/queue where semantics matter; simulate external outages via local servers/Toxiproxy. Fake time for retry logic, not to fake DB behavior. Load test event-loop lag, throughput, p95/p99, queue depth, pool utilization and memory; define budgets from baseline/SLO.

References: [AbortSignal](https://nodejs.org/api/globals.html#class-abortsignal), [Node event loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop), [Postgres concurrency](https://www.postgresql.org/docs/current/mvcc.html).
