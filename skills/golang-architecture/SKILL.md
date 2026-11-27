---
name: golang-architecture
description: Design, review or refactor Go package boundaries, service handlers and workers when context propagation, consumer-owned interfaces, concurrent writes or shutdown behavior affect the contract.
license: Apache-2.0
metadata:
  version: "1.1.0"
---

# Go service architecture

Trace one request from the handler or worker through its state change. Read the module's Go version, package imports and existing callers. Identify who owns the invariant, the goroutine lifetime and the observable error. A small package can keep parsing, a pure decision and an I/O call in separate functions.

## Make the boundary explicit

- Keep the consumer's interface as small as the operation. For an atomic update, expose one method covering the whole change. Two individually safe Get and Save calls can still lose an update. Assemble the concrete store in the binary.
- Pass the caller's `context.Context` first through blocking calls. Identify who cancels each goroutine, who waits for it, and who closes a channel after the last sender exits. Check the send path when a consumer can stop early.
- Decide which errors callers may match with `errors.Is` or `errors.As`. Wrapping with `%w` exposes the wrapped classification to callers. Translate driver errors at the adapter and map stable categories to the existing protocol at the handler.
- Preserve existing import paths and behavior during a refactor. Move a package behind `internal/` only after checking external callers. Add a service or port when it provides a real seam for policy, I/O or testing.

For a **design**, sketch the package imports and trace the runtime call through the injected port. For a **review**, cite the call site and an input or interleaving that changes the outcome. For a **refactor**, keep the handler callable throughout and run the closest behavior tests. Exercise concurrent paths with `go test -race` when shared memory is involved.

## References

- [Package layout, composition and import constraints](references/architecture.md)
- [Error matching and protocol translation](references/errors.md)
- [Goroutine ownership, transactions and queues](references/concurrency-persistence.md)
- [Go test strategy, vet and coverage scope](references/testing-quality.md)
- [Runnable profile sync and illustrative PostgreSQL adapter](references/examples.md)
- [Worked review of a concurrent write](references/workflow.md)
- [Durable agent runs and recovery](references/agent-runtime.md)
