# Rust async concurrency, transactions and reliability

![Owned tasks](../assets/diagrams/concurrency.svg)

## Ownership and synchronization
- Choose synchronous execution for pure/local work; Tokio for async I/O. Do not create a runtime per request, call `block_on` inside a runtime, or block executor workers with CPU-heavy operations.
- Move owned data into spawned tasks or use scoped concurrency without unnecessary `'static`. `Arc<T>` shares ownership, not mutation safety. Prefer immutable shared state, message passing, narrow `Mutex`/`RwLock` or atomics with a documented invariant. A synchronous mutex can protect a short non-await critical section; never hold it across `.await`. Async mutex is justified only when state must remain locked across async work; avoid serializing unrelated requests.
- `spawn_blocking` has different cancellation behavior: started work is generally not abortable. Bound it with permits, cooperative cancellation or isolate sustained CPU-heavy work on dedicated threads/Rayon. Do not assume abort stops all work.
- Own every task: request-local joins/`JoinSet`, service supervisor for long-lived tasks, explicit cancellation and join at shutdown. A dropped JoinHandle detaches; don't confuse detachment with cancellation. Use bounded `mpsc`, `Semaphore`, and queue admission/backpressure. Do not create thousands of futures eagerly without a bound.

```rust
// Illustrative Tokio + tokio-util; supervisor owns every spawned task.
let stop = tokio_util::sync::CancellationToken::new();
let mut tasks = tokio::task::JoinSet::new();
// Spawn from a bounded admission loop, each child observes stop.child_token().
// At shutdown: stop accepting, stop.cancel(), drain with a deadline;
// abort remaining tasks, join them and report failures. Do not ignore join errors.
```

Use propagated deadline and cancellation; derive children with linked tokens. `tokio::time::timeout` drops its future on timeout and cannot preempt non-yielding CPU work. Respect cancellation safety for reads/writes/channel receive and `select!` fairness. Bound concurrency by pool sizes and downstream quotas, not only CPU count. Use monotonic time for elapsed durations; inject clock for domain deadlines. Graceful shutdown order: stop ingress/admission, cancel or drain according to policy, persist checkpoints, wait for workers, close clients; record incomplete operations.

## Persistence and transaction ownership
Application owns transaction intent (atomic change across ports), infrastructure owns concrete `sqlx::Transaction`. Prefer atomic SQL for a single aggregate update rather than generic transaction abstractions. For multiple operations, expose a domain-specific transactional command or UoW returning a scoped transaction-backed repository; never return an adapter transaction to core. Avoid nested implicit commits. Use migrations, foreign keys, unique/check constraints, and tested isolation semantics.

Example contract: upsert profile by ID atomically; revision change increments version exactly once per committed distinct transition; same revision leaves version; update status semantics explicitly. Use `INSERT ... ON CONFLICT DO UPDATE` with `IS DISTINCT FROM`, or CAS `UPDATE ... WHERE version = expected`. Read-modify-write without lock/CAS loses updates. Hash revisions are not monotonic; if stale writes are forbidden, require source sequence or expected version. Define retry behavior and last-write policy. Keep transactions short; avoid LLM/network calls inside them. Use transactional outbox if DB plus external publication must survive crashes. A lost connection near commit makes outcome uncertain; use an idempotency key and reconciliation.

## Distributed workers
Define durable states, compare-and-set transitions, lease expiry and fencing tokens if a stale owner can write. Queue consumers acknowledge only after durable completion or durable handoff; handle at-least-once delivery, poison messages, DLQ and replay safety. Store operation IDs, not just process-local mutexes. Separate retry of an entire atomic operation from non-idempotent external effects. Bound retry attempts and use jittered backoff; record attempts and reason.

## Verification
Use barriers/channels rather than sleeps to force interleavings, `#[tokio::test]` with paused time where appropriate, `loom` for focused model checking of synchronization (not arbitrary production code), stress tests and real DB concurrency. Verify cancellation during I/O, shutdown, saturated queues, pool exhaustion, rollback, duplicate deliveries, ambiguous commit and stale leases. Use Miri for supported unsafe/UB-sensitive tests, not as a guarantee of race freedom. Measure latency, queue depth, retries, active tasks and resource utilization.

References: [Tokio tutorial](https://tokio.rs/tokio/tutorial), [Tokio shutdown](https://tokio.rs/tokio/topics/shutdown), [SQLx transactions](https://docs.rs/sqlx/latest/sqlx/struct.Transaction.html).
