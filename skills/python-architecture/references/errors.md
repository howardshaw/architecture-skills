# Python: layered exception handling

![Error flow](../assets/diagrams/errors.svg)

## Ownership

Domain defines invariant failures without HTTP/ORM concepts. Application defines expected use-case categories and port contracts. Infrastructure translates known technical failures into stable domain/application exceptions. Presentation registers centralized exception handlers and returns safe protocol-specific errors. Preserve the exception cause for diagnostic tooling without allowing clients to see it.

| Category | HTTP default | gRPC | Retry policy |
|---|---:|---|---|
| Invalid argument | 400 or 422 | InvalidArgument | No |
| Unauthenticated | 401 | Unauthenticated | Refresh credential only when safe |
| Permission denied | 403 | PermissionDenied | No |
| Not found | 404 | NotFound | Normally no |
| Conflict | 409 | AlreadyExists or Aborted | Reconcile only when contract permits |
| Failed precondition | 409 or 422 | FailedPrecondition | No until state changes |
| Rate limited | 429 | ResourceExhausted | Honor bounded retry and Retry-After |
| Dependency unavailable | 503 | Unavailable | Only safe, bounded retries |
| Dependency timeout | 504 when acting as gateway | DeadlineExceeded | Outcome may be unknown |
| Cancellation | Connection may be gone | Canceled | Propagate, do not retry canceled work |
| Unexpected internal | 500 | Internal | No blind retries |

Preserve existing API status/schema semantics. Separate request-schema validation (Pydantic/FastAPI) from application validation and domain invariants. Worker error policies distinguish ACK, retry, dead letter, and cancellation.

## Typed exceptions and chaining

```python
class ApplicationError(Exception):
    code = "APPLICATION_ERROR"

class ConflictError(ApplicationError):
    code = "CONFLICT"

class AgentAlreadyExistsError(ConflictError):
    code = "AGENT_ALREADY_EXISTS"

# Infrastructure example: recognize only the expected constraint.
try:
    await session.flush()
except IntegrityError as exc:
    if is_agent_id_constraint(exc):
        raise AgentAlreadyExistsError("Agent already exists") from exc
    raise PersistenceError("Failed to persist agent") from exc
```

`IntegrityError`, `PersistenceError` and constraint detection in the fragment are illustrative; define the port error and implement driver-specific inspection for the actual driver. Do not parse human-readable SQL error strings when structured SQLSTATE/constraint metadata is available. A failed flush invalidates the active transaction; the Unit of Work must roll back before the session is reused. Do not catch the error and continue writing in that transaction.

Use `raise ... from exc` to keep causality. Application code catches stable port errors, not `sqlalchemy.exc.*` or `httpx.*`. Use bare `raise` only inside an exception handler to re-raise the current exception; never use a bare `except:`. Catch broad `Exception` only at intentional recovery/ownership boundaries. Do not catch `BaseException` as a general recovery policy; `asyncio.CancelledError` must propagate after cleanup. For `TaskGroup`, account for exception groups when handling known child failures; do not silently discard sibling exceptions.

Timeouts, cancellation and transient provider failures have distinct semantics. An `asyncio.timeout()` scope raises `TimeoutError` outside the context; avoid misclassifying unrelated nested timeouts. On a network/commit timeout, remote success may be unknown: reconcile or use idempotency before retrying. Retrying invalid inputs or all exceptions is incorrect.

## Presentation and diagnostics

Register a central exception mapper; check more-specific subclasses before broader ones. Use safe predefined messages/codes, not arbitrary `str(exc)`. Return a stable envelope such as:

```json
{"error":{"code":"AGENT_ALREADY_EXISTS","message":"Agent already exists.","request_id":"req-123"}}
```

Map FastAPI request validation explicitly if a unified envelope is required, preserving documented field errors. Handle unknown exceptions as a safe 500 and record diagnostic context. Do not expose raw validation inputs if they may contain credentials or personal data. Logs/traces may record redacted exception context at one ownership boundary; avoid duplicate stack traces in every layer. Avoid using `assert` for runtime input validation (it can be disabled). Use `finally`/context managers for cleanup; do not swallow a primary error due to cleanup or return from `finally`.

## Required tests

- Domain invariant and application classifications; original exception chain where intended.
- Known unique constraint versus unexpected DB failure, rollback, dependency timeout and cancellation propagation.
- API mapping including framework validation, unexpected exception, stable code and redaction.
- Retry budget, safe replay, terminal versus transient failure; exception group handling if concurrent tasks can fail together.

References: [Python exceptions](https://docs.python.org/3/tutorial/errors.html), [asyncio task cancellation](https://docs.python.org/3/library/asyncio-task.html), [FastAPI error handling](https://fastapi.tiangolo.com/tutorial/handling-errors/).
