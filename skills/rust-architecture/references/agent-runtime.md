# Agent / workflow runtime extension (read only when applicable)

Keep product semantics separate from agent vendor and transport details. A runtime may intentionally encapsulate a vendor framework behind one adapter rather than reimplement it. Apply boundaries to the behavior you own.

## Capability boundaries

- Session: durable conversation identity, tenant/owner, ordering and retention.
- Run/Turn: execution identity, lifecycle, cancellation, budgets, execution leases and final outcome. Define state transitions and distinguish terminal from resumable states.
- Orchestration: invokes model/tool/memory/runtime ports, handles tool results and checkpoint policy; does not directly import vendor SDKs or read raw database sessions.
- Providers: model, tool executor, memory, sandbox, artifact store, checkpoint store, event publisher. Each port declares input/output, error semantics, limits, cancellation and idempotency. Do not force unrelated provider capabilities into one generic interface.
- Observability/evaluation: instrument adapters and execution boundaries; separate business execution state from telemetry. Keep versioned evaluation datasets, judges and evidence independent of production control flow.

## Durability and failure model

Define a transition table with allowed source/target state, initiating command, ownership check, persistent effects and idempotency key. Typical states might be queued, running, waiting, succeeded, failed, canceled; choose the actual product states, not a universal list. Store checkpoints with schema version, run ID and sequence. Validate ownership and sequence in the same transaction as a state update. Reject stale lease holders using fencing tokens where needed. Handle duplicate delivery and out-of-order events explicitly.

A database transaction cannot cover an external tool invocation. Persist intent and stable operation ID before a recoverable side effect where required. Use provider idempotency keys, durable outbox/inbox, or reconciliation; document what happens if execution succeeds but acknowledgement is lost. Do not promise exactly-once execution across independent systems. Never retry a tool that may charge money, mutate a resource or send a message unless replay is safe or authorized. Pause for required approval before sensitive side effects.

## Execution budgets and security

Set explicit maximum model turns, token/cost/time budgets, tool concurrency, queue capacity and payload sizes. Propagate cancellation to children and distinguish cancellation from failure. Bound or externalize large artifacts and results. Enforce tenant ownership, credential scopes and sandbox capabilities at trusted boundaries; treat model and tool outputs as untrusted inputs. Redact sensitive content from traces by default. Keep stable request/run/turn/span correlations; do not put user IDs or unbounded strings into metric labels.

## Testing versus evaluation

Deterministic unit/integration tests must assert state, messages, persisted records and tool dispatch using scripted or replayed responses. Include malformed tool arguments, invalid state transitions, timeouts, budget exhaustion, duplicate tool calls, failed recovery, cancellation, stale leases, interrupted writes and provider failures. Exercise actual persistence and queue semantics with isolated services. Test critical cancellation and restart paths without arbitrary sleep.

Separate live-model evaluation from software verification: version dataset/case IDs, model and harness versions, prompts, tool permissions, environment, rubric, scorer and repeats. Measure task outcomes, trajectory quality, safety, cost and latency; report uncertainty and failure classes. Distinguish invalid infrastructure attempts from valid failed attempts. Keep traces and artifact evidence with redaction. A judge score must not be the sole assertion for deterministic invariants; use exact/structured verifiers first when possible.

Run a small stable eval smoke set on suitable changes and a larger controlled evaluation on scheduled/release gates as justified. Do not invent scores or claim evaluation passed if no model/environment was available.

## Rust-specific runtime notes
Use owned serializable checkpoint data rather than borrowed runtime handles. Model state transitions with exhaustive enums and explicit result types. Supervise Tokio tasks and bound model/tool calls; map provider SDK errors at adapters. Keep cancellation tokens per run and reconcile ambiguous external effects after abort. Select static generic ports or dyn-compatible async trait objects consciously; no trait-object design requiring unsupported native async dispatch. Persist leases/fencing state in durable storage, not an Arc mutex alone.
