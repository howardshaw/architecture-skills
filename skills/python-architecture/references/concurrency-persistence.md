# Python: async concurrency, resource lifecycle and persistence

![Concurrency and transactions](../assets/diagrams/concurrency.svg)

## Async model and task ownership

- Keep pure domain logic synchronous; use `async def` at I/O boundaries when async clients are used. An async function does not make blocking SDK calls nonblocking. Use async clients or carefully bounded thread/process executors; CPU-intensive work may need processes or dedicated workers. Account for thread/process cancellation limitations.
- Prefer structured concurrency (`asyncio.TaskGroup` on Python 3.11+) for related tasks. A failing child cancels siblings; exceptions may arrive as an exception group. Use an explicit supervisor or durable job runner for background work that outlives a request. Do not use untracked `create_task()` as a job queue.
- Define caller deadlines, per-operation timeouts and cancellation semantics. Use `asyncio.timeout` on supported versions; propagate cancellation after cleanup. Do not use `shield` broadly to hide cancellation. Cancelling an await does not guarantee a remote call or thread stops.
- Bound concurrent I/O with semaphores or fixed workers; bound admission separately with bounded queues. Creating one task for every item may exhaust memory even if a semaphore caps active I/O.
- `asyncio.Lock` protects shared async state within one event loop, not other processes/threads. Avoid awaiting unrelated network calls while holding a lock. Use atomic DB updates or distributed ownership for cross-process invariants. Never assume the GIL or event loop proves race freedom.
- Use `async with`/`try/finally` for resources. Own HTTP clients, DB engine, worker supervisors and telemetry in application lifespan. On shutdown stop admissions, cancel/drain work with an explicit policy, await owned tasks, then dispose clients. Keep durable jobs recoverable.

Illustrative fixed-worker pattern (Python 3.11+, bounded input assumed):

```python
async def run_batch(items, process, workers=8):
    if workers < 1:
        raise ValueError("workers must be positive")
    queue = asyncio.Queue(maxsize=workers * 2)
    stop = object()

    async def produce():
        for item in items:
            await queue.put(item)
        for _ in range(workers):
            await queue.put(stop)

    async def consume():
        while True:
            item = await queue.get()
            try:
                if item is stop:
                    return
                await process(item)
            finally:
                queue.task_done()

    async with asyncio.TaskGroup() as group:
        group.create_task(produce())
        for _ in range(workers):
            group.create_task(consume())
```

Choose fail-fast or collect-results semantics for the batch. Adapt types and supported Python version. A child failure cancels the producer and siblings. This is an in-process batch, not durable execution.

## SQLAlchemy sessions and Unit of Work

- Share a configured engine and session factory, not an `AsyncSession`. Each independent concurrent task gets its own session and transaction. Do not execute parallel operations against the same session/connection. If operations require one transaction, sequence them or use suitable atomic SQL.
- Application owns transaction intent through a Unit of Work port; infrastructure owns session creation, transaction begin/commit/rollback/close. Repositories should not commit implicitly. Use `flush` when needed for constraints or generated values; transaction success is not guaranteed until commit succeeds.
- Return fully materialized domain/application values, not expired/lazy ORM objects that may trigger I/O outside session scope. Select eager loading or explicit projections; handle N+1 queries. `expire_on_commit=False` can be appropriate for async use, but does not remove stale-data risks.
- Let exceptions propagate through transaction scope so rollback occurs. Translate errors at the correct boundary, including failures at commit time. Never keep using a session with a failed transaction until rolled back.

Illustrative infrastructure shape:

```python
@asynccontextmanager
async def within(self):
    try:
        async with self.session_factory() as session:
            async with session.begin():
                yield Stores(agents=AgentRepository(session))
    except SQLAlchemyError as exc:
        raise classify_persistence_error(exc) from exc
```

The outer adapter classifies infrastructure errors including commit failures. The yielded stores are scoped to the transaction; do not return/retain them or run uncoordinated concurrent tasks. An application-defined protocol exposes only domain-specific stores and async context manager semantics. If a repository already translates a known domain conflict, do not reclassify it as an internal failure. Cancellation must propagate after cleanup. Account for cleanup behavior of the actual driver; do not claim rollback or commit succeeded without evidence.

## Data consistency

Use Alembic (or existing migration tool), typed SQLAlchemy Core/ORM or parameterized SQL, database constraints, explicit nullability and indexes. A read followed by a write is not safe solely because it runs inside a transaction. Use atomic upserts, conditional updates, row locks or optimistic concurrency with an explicit isolation strategy. Distinguish content revision from monotonic source ordering. Define status/version/timestamp semantics. Use short transactions; perform model/tool/network I/O outside unless explicitly justified.

Retries require classification, bounded time/attempts, backoff with jitter and idempotency. Retry a whole transaction after a recognized transient failure, not individual statements in a failed transaction. Connection loss at commit can make the outcome unknown; reconcile before replaying non-idempotent changes. For DB plus external effects, use durable operation IDs, an outbox/inbox or other appropriate recovery mechanism. A transaction cannot make independent external side effects exactly once.

## Durable queues

For broker/Redis consumers, define ack, retry, DLQ, reclaim, lease and fencing semantics. Ack after the required durable state change, not merely after receiving a message. Bound prefetch, concurrency and retries. Test duplicate and out-of-order deliveries, stale owners, backpressure and crash/restart. In multi-process workers, in-memory locks and queues do not provide cross-process consistency.

## Validation

Test with separate real DB sessions for concurrent writes. Cover rollback, CAS conflicts, cancellation during waits/I/O, queue saturation, cleanup, shutdown and recovery. Use deterministic Events/barriers, not arbitrary sleeps; place test-level timeouts to detect hangs. Check no pending tasks leak; exercise real external protocol behavior with controlled servers. Async concurrency tests are not a general-purpose race detector.

References: [asyncio tasks](https://docs.python.org/3/library/asyncio-task.html), [SQLAlchemy asyncio](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html), [PostgreSQL transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html).
