# Go: concurrency, resource lifecycle and persistence

![Concurrency and transactions](../assets/diagrams/concurrency.svg)

## Ownership and deadlines

- Start work with the caller's context; derive bounded deadlines where needed, `defer cancel()` and pass the derived context to I/O. Detached durable work uses a supervisor-owned lifecycle context and persists task identity; do not accidentally detach request work with `context.Background()`.
- Own goroutines: the creator arranges termination, cancellation and joining. Use `errgroup.WithContext` for related subtasks when suitable, plus `SetLimit` or a bounded worker pool. Never use the canceled errgroup context for subsequent work after `Wait`.
- Channels communicate ownership and results. The sending owner closes channels; do not close from consumers. Select on cancellation for potentially blocked sends and receives. Avoid leaking a worker after an early return.
- Use `sync.Mutex`, `RWMutex`, atomics or channel ownership for shared mutable state. Document lock order, protect compound invariants, avoid holding locks across network I/O, and do not copy structs containing locks after use. A race-free implementation can still violate business ordering.
- Bound admission, queue length, concurrency and memory. Set an explicit overload policy (reject, wait with deadline, or durable queue); apply per-tenant limits if needed. Distinguish request cancellation from durable job cancellation.
- Graceful shutdown: stop admissions, cancel/drain according to policy, wait with a bounded deadline, flush necessary state/telemetry, then close shared clients. Stop tickers; close rows, files and response bodies; handle cleanup errors deliberately.

Example (illustrative, uses `golang.org/x/sync/errgroup`):

```go
g, gctx := errgroup.WithContext(ctx)
g.SetLimit(8)
for _, item := range items {
    item := item // safe on pre-Go 1.22 range semantics too
    if gctx.Err() != nil { break }
    g.Go(func() error { return process(gctx, item) })
}
if err := g.Wait(); err != nil { return err }
return ctx.Err()
```

`SetLimit` bounds active goroutines, but submission can block; use a cancellation-aware producer/worker design for large or streaming workloads. Do not append to a shared result slice concurrently without synchronization; allocate independent result slots or use an owner goroutine.

## Transaction boundaries

Application defines the unit of work; infrastructure implements transactions via pgx or sqlc. A single atomic SQL operation usually needs no explicit multi-statement transaction. Multiple dependent writes should share a transaction with a clear commit/rollback owner. Do not begin an unrelated transaction in every repository call or pass `pgx.Tx` into application code.

```go
// Application contract, illustrative.
type UnitOfWork interface {
    Within(ctx context.Context, fn func(Stores) error) error
}
// Stores exposes transaction-scoped, domain-specific ports.
```

The callback must not escape transaction-scoped repositories, create uncoordinated goroutines on the same transaction, or commit itself. The infrastructure begins the transaction, constructs bound repositories using DBTX or `sqlc.WithTx`, rolls back on failure/panic, commits only after success, and reports commit failure. Use a bounded cleanup context if the request context is already canceled and the driver requires it for rollback. Do not reuse a finished transaction. `pgxpool.Pool` is safe for concurrent access; a single `pgx.Conn` and a transaction bound to it should not be shared for concurrent operations.

## Data consistency and SQL

- Use parameterized SQL, migrations (Goose/Atlas or existing tool), constraints, unique indexes and explicit nullability. Prefer `pgx + sqlc` for complex SQL and typed parameters; avoid leaking generated models.
- Choose appropriate isolation; a transaction alone does not make read-modify-write safe. Use atomic `UPDATE`, `INSERT ... ON CONFLICT`, optimistic version predicates, or row locks where applicable. Detect zero affected rows if using CAS. Treat version equality and source ordering as separate concepts.
- For concurrent profile sync, keep revision-driven version changes in an atomic statement. If a stale source update must be rejected, use a source sequence or CAS; a content hash cannot order updates. Define timestamps explicitly (configuration change versus any state change).
- Avoid holding a transaction during a remote model/tool call. Use durable intent/outbox, idempotency and reconciliation only where needed. Document crash points and delivery semantics; never claim cross-system exactly-once delivery without proof.
- Retry complete transactions on recognized retryable failures with a bounded budget, backoff and jitter. Do not retry non-idempotent external side effects automatically. A commit response lost to a network fault may leave an uncertain outcome.

## Queue and worker model

With a durable broker or Redis Streams, define delivery, acknowledgement, retry, dead-letter, ownership and reclaim semantics. Acknowledge only after the required durable effects are committed. Use stable message IDs, deduplication and leases/fencing when old owners can resume. Cap retries and surface poison messages. Avoid claiming new work after shutdown begins. Separate infrastructure failures from valid business failures.

## Validation

Test concurrent writes with distinct DB sessions, CAS conflicts, rollback, duplicate delivery, cancellation while blocked, queue saturation, graceful shutdown, connection cleanup, and recovery after partial side effects. Use synchronization barriers rather than timing guesses. Run `go test -race` on relevant packages; it detects exercised data races but does not prove the absence of logical races, deadlocks or lost updates.

References: [Go pipelines and cancellation](https://go.dev/blog/pipelines), [errgroup](https://pkg.go.dev/golang.org/x/sync/errgroup), [PostgreSQL INSERT](https://www.postgresql.org/docs/current/sql-insert.html), [pgxpool](https://pkg.go.dev/github.com/jackc/pgx/v5/pgxpool).
