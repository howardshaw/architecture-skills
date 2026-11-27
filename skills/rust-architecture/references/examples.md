# Rust Agent Profile Sync example

The [standalone Cargo example](../assets/example/Cargo.toml) uses standard-library Rust only. It demonstrates validated domain input, application-owned repository contract, an atomic in-memory adapter, typed errors, and contract/concurrent tests. It is intentionally synchronous so ownership and contracts are visible without requiring Tokio/SQLx. It does not prove real database concurrency or async task cancellation.

```sh
cd assets/example
cargo fmt --all -- --check
cargo clippy --all-targets --locked -- -D warnings
cargo test --locked
```

Core contract: profile ID and revision are non-empty; version starts at 1, changes only on distinct revision, same revision is a no-op; concurrent distinct revisions serialize. This intentionally does not reject out-of-order revisions; hash identity is not a clock. Tests cover input, idempotency, error, and concurrent writes. The in-memory `Mutex` is a short synchronous critical section; no await is performed while locked.

The A → B → A test records three accepted configuration versions. Replaying old content after another change counts as a new transition under this contract. Use an expected version or source sequence when writers must reject stale input.

## Async production port (illustrative, not included in compiled sample)
Use static dispatch with native async traits when possible. For runtime-selectable providers, choose object-safe boxed futures or async-trait. For example:

```rust
use std::{future::Future, pin::Pin};
// Profile, SyncOutcome and StoreError are application/domain values.
trait AsyncProfileRepository: Send + Sync {
    fn upsert<'a>(&'a self, p: &'a Profile)
        -> Pin<Box<dyn Future<Output = Result<SyncOutcome, StoreError>> + Send + 'a>>;
}
```

Use a cancellation token and request budget in the application/adapter contract if the use case requires cancellation. The boxed future can be polled while borrowing the repository; spawned tasks need appropriate ownership and lifetime. Concrete SQLx adapter owns `PgPool` and maps known DB errors; a thin Axum handler parses/validates input and delegates; bootstrap wires adapters and lifecycle. Use SQLx checked macros only with schema/offline data aligned; do not expose SQLx types to core.

## SQL contract (illustrative)
```sql
INSERT INTO agent_profiles(id, revision, version)
VALUES ($1, $2, 1)
ON CONFLICT(id) DO UPDATE SET
  version = agent_profiles.version + CASE
    WHEN agent_profiles.revision IS DISTINCT FROM EXCLUDED.revision THEN 1 ELSE 0 END,
  revision = EXCLUDED.revision
RETURNING version;
```

The statement returns the version visible inside the transaction. Publish the result after commit succeeds. To implement the port’s `changed` flag, design an atomic result (e.g. database-specific returned old/new values where supported, or a locked transaction with a safe insert-race policy). Do not infer it from a stale read. `revision` should be NOT NULL, version positive. Check DB numeric overflow policy; PostgreSQL bigint differs from Rust u64. Decide whether metadata-only changes update timestamps. Use monotonic sequence/CAS for stale writes. Run real migration and parallel contract tests for PostgreSQL. Adapter code, Axum/Tokio and SQLx are guidance, not locally validated integrations.
