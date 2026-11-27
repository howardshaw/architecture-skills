# Rust error handling: typed Result and boundary mapping

![Error translation](../assets/diagrams/errors.svg)

Return `Result<T, E>` for recoverable failures; use `Option<T>` for meaningful absence. Define stable error variants in the owning core/application crate. Use `thiserror` (or manual Display/Error) for library errors. `anyhow::Context` is useful at the executable/composition boundary, but a public core contract should not depend on downcasting arbitrary strings or SDK errors. Panic indicates a violated programmer invariant, not a user error or network timeout. Do not use `unwrap`, `expect`, indexing or arithmetic that can panic on untrusted inputs; explicit proof or test-only use is acceptable. `?` is not automatic classification: translate errors at the ownership boundary.

| Category | Example | Protocol decision |
| --- | --- | --- |
| InvalidInput | invalid ID | 400/422 |
| NotFound | profile absent | 404 |
| Conflict | version mismatch/known unique constraint | 409 |
| Forbidden | tenant access denied | 403 (or intentional 404) |
| FailedPrecondition | illegal transition | 409/422 by contract |
| RateLimited | quota exceeded | 429 |
| Unavailable | dependency down | 503 |
| Timeout | upstream timed out | 504 when acting as gateway; contract otherwise |
| Cancelled | request/shutdown cancelled | stop work; respond only if transport can |
| Internal | bug, unknown DB failure | 500, safe message |

`thiserror` variants may carry semantic fields and opaque source errors. Do not place `sqlx::Error` in public application types. A boundary can retain a boxed `Error + Send + Sync` source for diagnostic chaining without requiring consumers to inspect it. Known SQLSTATE and named constraints map to semantic conflicts; other constraint violations or decode failures are internal/persistence errors. Preserve correlation IDs, safe context and source; log only at an owning boundary, never expose secrets, prompts, SQL or stack dumps to clients.

```rust
// Illustrative: application-owned error type, no SQLx/Axum imports.
#[derive(Debug, thiserror::Error)]
pub enum SyncError {
    #[error("profile conflict")]
    Conflict,
    #[error("storage unavailable")]
    Unavailable { #[source] source: Box<dyn std::error::Error + Send + Sync> },
    #[error("operation cancelled")]
    Cancelled,
    #[error("storage failure")]
    Internal { #[source] source: Box<dyn std::error::Error + Send + Sync> },
}
```

Use a local transport error wrapper implementing Axum `IntoResponse`, with a match on semantic variants; never implement transport traits in the core crate. Use consistent problem schema `{code,message,request_id}` or RFC 9457 Problem Details. Do not serialize raw `Display` from source errors. In CLI, map invalid input, expected failures, and internal errors to documented exit codes. In workers, distinguish retry/dead-letter/ack and preserve message ownership until durable result.

## Cancellation and failure
Distinguish task cancellation, panic (`JoinError`), deadline, overload, and dependency timeouts. Tokio cancellation generally drops a future; it does not guarantee a remote write was aborted. Treat unknown commit/outcome as ambiguous, reconcile or use an idempotency key before retrying. If using `select!`, verify cancellation safety of selected operations; do not drop a partially executed non-cancel-safe future unintentionally. Capture join errors and ensure cleanup. Do not retry every error: classify by operation idempotency, retry budget and explicit transient evidence. Serialization failures/deadlocks may warrant retrying the whole transaction, not a statement within a failed transaction.

Test exact semantic category, safe body, unknown internal error mapping, known constraints, source retention, cancellation and no duplicated logs. Test real driver constraint codes in integration tests. See [Rust error trait](https://doc.rust-lang.org/std/error/trait.Error.html) and [thiserror](https://docs.rs/thiserror/).
