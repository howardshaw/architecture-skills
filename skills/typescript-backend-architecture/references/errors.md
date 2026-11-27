'
# TypeScript backend error taxonomy and translation

![Layered errors](../assets/diagrams/errors.svg)

Pick consistent expected-failure contracts: typed `Error` subclasses with stable codes, or discriminated `Result<T,E>` for expected branches. Exceptions remain possible in either strategy, so handle unexpected failures at ownership boundaries. TypeScript has no checked exceptions; `catch (error: unknown)` then narrow. Don't `throw 'string'`, throw raw SDK responses, assume `error as Error`, or depend on free-form messages for semantics. Use native `Error` with `cause` for safe internal diagnostic chaining. Preserve stack/cause; never serialize them into a public error response. Map errors once in transport or worker boundary; log once where response/recovery is decided.

| Stable code | Typical HTTP | Meaning |
| --- | --- | --- |
| INVALID_ARGUMENT | 400/422 | invalid shape or business input |
| UNAUTHENTICATED | 401 | missing/invalid authentication |
| PERMISSION_DENIED | 403 | unauthorized action (or intentional 404) |
| NOT_FOUND | 404 | missing resource |
| CONFLICT | 409 | unique/version conflict |
| FAILED_PRECONDITION | 409/422 | invalid state transition |
| RATE_LIMITED | 429 | quota/rate limit |
| DEPENDENCY_UNAVAILABLE | 503 | transient dependency outage |
| DEPENDENCY_TIMEOUT | 504 | upstream timeout when gateway; contract otherwise |
| CANCELLED | no new response after disconnect | task cancellation |
| INTERNAL | 500 | unexpected problem |

```ts
// Application-owned error; illustrative.
export class AppError extends Error {
  constructor(readonly code: 'CONFLICT' | 'INTERNAL', options?: ErrorOptions) {
    super(code, options); this.name = 'AppError';
  }
}
// Adapter: match real driver code + named constraint, not substring of message.
// Transport: map AppError.code to allowlisted status, code and safe message.
```

Translate Prisma/pg/Redis/network errors at the adapter boundary, identifying named unique constraints for known business conflicts. Do not map all integrity errors to 409: missing required data or broken migrations are internal faults. Use structural validation when errors cross process boundaries or multiple library copies; `instanceof` alone can be unreliable there. Public responses use stable code, safe message, request/trace ID, optionally safe validation issues. Never expose stack, SQL, secret, provider payload or unbounded user-controlled fields. Validate `Retry-After` policy and distinguish client quotas from upstream outages. Central handler must distinguish user cancellation, dependency deadline and application overload; don't return a fabricated HTTP status if the client is already disconnected.

## Async failure ownership
Always await or explicitly supervise promises. A `.catch` must recover, classify or report, not swallow. An unhandled rejection/process crash is an operational fault; log and shut down safely according to policy rather than continuing an unknown broken state. Never install process handlers merely to hide crashes. Cancellation is cooperative: inspect `signal.aborted` and propagate signal; normalize abort only if context proves it, not every network error. An upstream timeout can leave unknown remote side effects. Retry only safe operations with bounded budget/backoff and idempotency. Worker error policy maps to retry, DLQ, permanent failure or acknowledgment after durable commit. Do not repeat side effects solely because error is retryable.

## Tests
Validate error code and status, cause retention, known DB constraints with real DB, unknown exceptions safe 500, auth and validation, cancellation/timeout, retry budget, and no secret leaks. Avoid checking only raw message text. Use RFC 9457 Problem Details or a documented consistent error envelope.

References: [Node errors](https://nodejs.org/api/errors.html), [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html).
