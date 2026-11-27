---
name: python-architecture
description: Design, review or refactor Python service and library boundaries when framework coupling, exception contracts, asyncio task ownership or database session lifetime affects behavior.
license: Apache-2.0
metadata:
  version: "1.1.0"
---

# Python application architecture

Follow one entry point from validated input to a returned value or committed write. Read the supported Python version and identify framework objects, session ownership, blocking calls and callers that rely on exceptions. Keep small pure transformations as functions.

## Make the boundary explicit

- Keep HTTP DTOs, ORM rows and lazy relationships inside their adapters. Return values that callers can still use after the session closes. Define a narrow `Protocol` when a use case needs an external operation with substitutable implementations.
- Give an atomic use case one transaction owner. With SQLAlchemy, let repository operations use the active session and leave commit/rollback to that owner. An independent concurrent task needs its own session. Creating separate sessions also creates separate transaction scopes.
- Use `async with` or `finally` for cleanup and propagate cancellation. A timeout while awaiting a thread or an external commit may leave work in progress. Use an operation key or a read-back when the caller must recover an uncertain outcome.
- Translate known driver errors to exceptions callers can handle, retaining the cause with `raise ... from exc`. Classify failures from flush and commit as well as execute. Keep database diagnostics out of public messages.

For a **design**, specify public values, sync/async API and the owner of each resource. For a **review**, follow an exception or cancellation all the way through cleanup. For a **refactor**, characterize a public caller, extract one seam and test its success and failure behavior under the project's supported interpreter.

## References

- [Package layout, Protocols and import checks](references/architecture.md)
- [Exception translation, chaining and redaction](references/errors.md)
- [Task groups, AsyncSession and transactions](references/concurrency-persistence.md)
- [Typing, async tests and coverage scope](references/testing-quality.md)
- [Runnable async profile sync and illustrative SQLAlchemy adapter](references/examples.md)
- [Worked review of an atomic batch](references/workflow.md)
- [Durable agent runs and recovery](references/agent-runtime.md)
