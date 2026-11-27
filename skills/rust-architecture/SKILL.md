---
name: rust-architecture
description: Design, review or refactor Rust crate boundaries, public types, trait-based adapters and Tokio workers when ownership, error compatibility or task lifetime drives the design.
license: Apache-2.0
metadata:
  version: "1.1.0"
---

# Rust service and library architecture

Start with the public function or binary entry point. Inspect the minimum supported Rust version, enabled Cargo features and callers. Trace who owns the input, the result and any spawned task. Modules with restricted visibility often suffice inside one crate. Split crates when the compiler needs to enforce a dependency direction or a library has independent consumers.

## Make the boundary explicit

- Encode validated values and legal states in types with private fields and constructors. Borrow while the caller owns the data. Move owned values into long-lived jobs. Keep pool handles and borrowed rows inside adapters.
- Introduce a trait where the consumer needs a behavioral contract. Generics work for one implementation selected at composition. For a heterogeneous provider collection, check dyn compatibility, ownership and the future's `Send` bound against the runtime and MSRV.
- Return typed `Result` errors that callers can match. Decide whether adding enum variants must remain compatible before publishing a library API. Translate dependencies at the adapter and attach diagnostic context at the executable boundary.
- Identify who owns each task handle and its shutdown budget. Dropping a Tokio `JoinHandle` detaches the task. Send cancellation, then join or abort and observe completion according to the operation's contract. Keep synchronous lock guards out of suspension points.

For a **design**, specify the ownership and failure contract at the call site. For a **review**, show the reachable lifetime, feature combination or interleaving behind a finding. For a **refactor**, change one module boundary at a time and compile the supported targets/features plus their public callers.

## References

- [Modules, workspaces, trait ports and visibility](references/architecture.md)
- [Typed errors and public mappings](references/errors.md)
- [Async ownership, persistence and shutdown](references/concurrency-persistence.md)
- [Cargo checks, feature matrices and test strategy](references/testing-quality.md)
- [Runnable synchronous store and illustrative async/SQL ports](references/examples.md)
- [Worked review of a detached worker](references/workflow.md)
- [Durable agent runs and recovery](references/agent-runtime.md)
