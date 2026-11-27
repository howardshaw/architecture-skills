# Go: architecture, packages and dependency rules

## Dependency view (compile-time imports)

![Layer dependencies](../assets/diagrams/layers.svg)

Runtime calls travel from transport to a use case to a port implementation. Source imports point inward: the application owns the outbound contract and does not import its implementation. Infrastructure legitimately depends on PostgreSQL, Redis or a vendor SDK; do not attempt to eliminate this coupling within the adapter. The composition root is the only place that needs to know concrete implementations together.

| Layer | Owns | Must not own |
|---|---|---|
| Domain | Entities, values, invariants, state transitions, domain errors | I/O, pgx, HTTP status, global mutable state |
| Application | Use cases, orchestration, port contracts, authz, transaction intent | SQL statements, HTTP responses, vendor SDK types |
| Infrastructure | Port implementations, schema mapping, constraints, DBTX, external calls | Unrelated business decisions, protocol mapping |
| Transport | Decode/validate, authenticate, invoke use case, encode/map errors | SQL, business invariants, implicit commits |
| Composition | Config, dependency wiring, server/worker lifecycle | Domain rules |

## Feature-first module organization

![Modules](../assets/diagrams/modules.svg)

```text
cmd/server/main.go
internal/
  bootstrap/             # construction and shutdown
  agent/
    domain/              # profile.go, revision.go, errors.go
    application/         # sync.go, ports.go, errors.go
    infrastructure/
      postgres/          # repository.go, queries/, dbsqlc/
    transport/http/      # handler.go, schema.go
  session/               # own domain, application, adapters as needed
  run/                   # own state, persistence and use cases
  shared/                # minimal, stable shared kernel only
    kernel/
    infrastructure/      # connection factories, telemetry
    transport/           # safe protocol error mapping
migrations/
  000001_create_profiles.sql
integration/             # cross-package integration/E2E if needed
docs/architecture.md
docs/adr/
go.mod
go.sum
```

Put unit tests beside code (`*_test.go`); integration tests may live beside adapters behind explicit test tags or in dedicated directories. A simple feature can be a single package; split only when boundaries carry meaning. Do not export internals just to test them. Avoid package names `utils`, `common`, `interfaces`, `models` without a cohesive responsibility.

## Ports and modeling

- Define a narrow consumer-owned interface in the use-case package. A storage contract expresses intent (e.g. `ClaimPending`, `SaveCheckpoint`, `SyncProfile`), not generic CRUD or SQL. Expose domain/app types, `context.Context` and stable errors, never `pgx.Tx`, `pgx.Row`, sqlc generated models or vendor responses.
- Use value types and explicit constructors/state transitions for important invariants. Prefer ordinary functions for pure rules; do not build rich aggregates for trivial data.
- Transport DTOs represent public compatibility. Map at boundaries when shapes or lifecycles differ. Persistence row types belong to adapters. Do not duplicate identical types mechanically when a stable shared value is sufficient.
- Query/read models can be projection-oriented and bypass aggregate reconstruction through an application query port, not via SQL in handlers. Full CQRS is optional.
- Define shared contracts narrowly. A module may call another module's application API or consume a versioned event. Avoid import cycles and direct writes to another module's private tables. Define atomic cross-module operations deliberately rather than silently sharing a global transaction.
- Keep business decisions about versions, status and policy in domain/application contracts; use atomic DB operations to enforce these semantics. Document ordering, idempotency and concurrent behavior in the port.

## Dependency enforcement

Enforce package imports with a project-specific rule, e.g. golangci-lint depguard, or a small CI architecture test over `go list -json ./...`. Derive allowed prefixes from the actual `go.mod` module path. Check production packages and transitive paths, and account for build tags and generated code. Do not rely only on directory names.

| Importer | Allowed internal targets | Explicitly forbidden |
|---|---|---|
| feature/domain | own domain, shared/kernel | application, infrastructure, transport, bootstrap |
| feature/application | own application/domain, public module contracts, shared/kernel | infrastructure, transport, bootstrap |
| feature/infrastructure | own application/domain, shared infra | transport, bootstrap; other feature internals |
| feature/transport | own application/domain, shared transport | infrastructure, bootstrap; private other features |
| bootstrap/cmd | all for wiring | use as a dependency of business packages |

Additionally forbid outer-framework libraries in domain/application (`github.com/jackc/pgx`, HTTP framework packages, vendor SDK prefixes as relevant). Allow selected neutral libraries only if they do not violate the boundary. Go's `internal` visibility is useful but does not by itself enforce layer or sibling-module rules. Include a negative fixture or test that demonstrates a forbidden import fails CI. A `go list` guard must consider `Imports`, and relevant `TestImports`/`XTestImports` under the project's test policy; never confuse an import graph with the runtime call graph.

## When to choose an alternative

Use a flat package for simple scripts, a conventional layered package layout for small CRUD applications, or a feature-first modular layout for larger products. Extract a microservice only for justified ownership, scaling, security or deployment boundaries; document distributed consistency and operations cost. A repository abstraction is valuable for business use cases, not for every direct infrastructure maintenance script.

References: [Go module layout](https://go.dev/doc/modules/layout), [sqlc documentation](https://docs.sqlc.dev/), [pgx](https://github.com/jackc/pgx).
