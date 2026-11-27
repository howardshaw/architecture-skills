---
name: typescript-backend-architecture
description: Design, review or refactor Node.js APIs, workers and server-side TypeScript modules when runtime validation, transaction scope, cancellation or retry behavior crosses a service boundary.
license: Apache-2.0
metadata:
  version: "1.1.0"
---

# TypeScript backend architecture

Trace a request or delivery from input through validation, authorization and side effects to its response or acknowledgement. Read the Node target, ESM/CommonJS settings, strictness and actual entry points. For a full-stack route, apply this guidance to its server-side operation.

## Make the boundary explicit

- Treat JSON and caught errors as `unknown`. Narrow them at the boundary, including missing versus null fields when they have distinct meanings. Use a discriminated union for business states when callers need exhaustive handling.
- Let the use case name the behavior its port must guarantee. Keep framework request objects and ORM transactions inside adapters. Execute dependent writes on the same transaction client and expose success after commit.
- Pass an `AbortSignal` to operations that support it. A rejected promise can leave siblings running, and racing a timeout only bounds the wait. Bound concurrency and account for in-flight work on shutdown.
- Translate expected adapter failures into stable codes, preserve internal causes and map codes centrally. A disconnected client, an upstream timeout and an unknown commit outcome require different recovery decisions. Reconcile uncertain writes before replaying them.

For a **design**, show the runtime data contract, commit point and owner of retries. For a **review**, cite the execution path across an `await` or a malformed input the type system admits at runtime. For a **refactor**, keep a route or consumer running while extracting one typed boundary, then exercise it with real serialized input.

## References

- [Feature modules, framework adapters and imports](references/architecture.md)
- [Error codes, causes and protocol mapping](references/errors.md)
- [Promises, abort, transaction scope and delivery](references/concurrency-persistence.md)
- [Type checking, contract tests and CI](references/testing-quality.md)
- [Runnable Node service and illustrative PostgreSQL upsert](references/examples.md)
- [Worked review of a worker retry](references/workflow.md)
- [Durable agent runs and recovery](references/agent-runtime.md)
