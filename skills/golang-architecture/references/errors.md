# Go: layered errors and protocol mapping

![Error flow](../assets/diagrams/errors.svg)

## Ownership and taxonomy

- Domain: errors for domain invariants (invalid transition, invalid profile, conflicting identity). Use stable sentinels or typed errors with safe structured fields. No HTTP status, SQLSTATE, driver or RPC types.
- Application: use-case-facing failure categories and stable codes. Map domain errors where necessary, authorize access, and decide whether to retry or recover. Ports declare expected errors.
- Infrastructure: interpret errors from pgx, SQL, Redis, HTTP, RPC or vendor SDKs. Translate only recognized conditions into stable port-level categories; retain diagnostic context without making driver types part of the public error contract.
- Transport: map known categories centrally into protocol status, stable code, safe message and correlation ID. Unknown errors become safe internal failures. Log once at an ownership boundary with structured context; metrics/traces may record the category without copying payloads.

| Category | HTTP default | gRPC | Retry policy |
|---|---:|---|---|
| Invalid argument | 400 | InvalidArgument | No |
| Unauthenticated | 401 | Unauthenticated | After credential refresh only if safe |
| Permission denied | 403 | PermissionDenied | No |
| Not found | 404 | NotFound | Normally no |
| Conflict | 409 | AlreadyExists or Aborted | Only if semantics permit reconciliation |
| Failed precondition | 409 or 422 | FailedPrecondition | No until state changes |
| Rate limited | 429 | ResourceExhausted | Honor retry budget/Retry-After where available |
| Unavailable | 503 | Unavailable | Bounded and idempotent only |
| Dependency timeout | 504 when acting as gateway | DeadlineExceeded | Outcome may be unknown |
| Cancellation | Connection may be gone | Canceled | Do not retry canceled work |
| Unexpected internal | 500 | Internal | Do not blindly retry |

Preserve existing public status contracts unless intentionally versioned. CLI may map categories to documented exit codes; workers map to ACK, retry, DLQ, or canceled outcome. Do not requeue permanently invalid data forever.

## Idiomatic patterns

```go
var ErrNotFound = errors.New("not found")
var ErrConflict = errors.New("conflict")

// Wrapping adds context and preserves the stable classification.
return fmt.Errorf("sync profile %s: %w", safeID, ErrConflict)

// Inspect with errors.Is / errors.As, not string equality.
if errors.Is(err, ErrConflict) { /* map at the boundary */ }
```

Use `errors.As` for typed data. Prefer stable error codes at transport boundaries. Do not expose arbitrary `err.Error()` as a client message. Treat `context.Canceled` and `context.DeadlineExceeded` separately; check them before classifying a network or driver failure. Do not suppress cancellation by returning success. `errors.Join` can preserve multiple failures (e.g. cleanup errors) when the project's Go version supports it; do not obscure a primary failure.

Go wrapping makes the wrapped value part of the observable error chain. If raw technology errors must remain private, do not `%w` a driver error across the port. Classify it at the adapter, retain a redacted diagnostic internally (or use an opaque cause not exposed through `Unwrap`) and return a stable error. If the project deliberately preserves the cause with `%w`, business code still must not depend on driver types, and transport/log redaction remains mandatory.

Example adapter decision: a pgx `*pgconn.PgError` with SQLSTATE `23505` and the known agent-ID unique constraint may map to `ErrAgentAlreadyExists`; a different constraint must not be silently treated as the same business failure. `pgx.ErrNoRows` may map to `ErrNotFound` when the operation contract defines missing data as an error. Serialization failure (`40001`) or deadlock (`40P01`) may permit retry of a complete transaction, subject to budget and safety. A failed commit due to connection loss may have an unknown outcome; reconcile before replaying non-idempotent work.

## Transport boundary

A central mapper returns an error envelope, e.g. `{ "error": { "code": "AGENT_ALREADY_EXISTS", "message": "Agent already exists.", "request_id": "req-123" } }`. Validate before serialization, do not leak SQL, credentials, stack traces, file paths or sensitive request content. Unknown errors should still be observable internally. Avoid logging at every propagation step; if the adapter owns restricted cause diagnostics, coordinate with outer logging to avoid duplicate full error logs.

## Required tests

- Each expected domain/port error propagates with the intended classification; wrapping preserves matching with `errors.Is/As`.
- Known unique constraint conflict versus unexpected integrity failure; missing record; timeouts and cancellation.
- HTTP/gRPC/CLI mapping is consistent, unknown errors return safe responses, and sensitive cause details never appear externally.
- Retry policy respects category, deadline, idempotency and attempt budget; worker terminal errors do not loop forever.

Reference: [Go errors package](https://pkg.go.dev/errors), [Go context](https://pkg.go.dev/context).
