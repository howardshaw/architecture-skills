# Rust architecture: boundaries, ownership and workspaces

![Dependency direction](../assets/diagrams/layers.svg)

## Select the topology
- Small library/CLI: a single crate, cohesive modules, pure core and a narrow adapter. Do not require async or a repository for local pure operations.
- Service: one crate with feature modules (`agent`, `session`, `run`) and `domain/application/adapters` inside as complexity grows. Bootstrap in `main.rs` or `bin/`.
- Platform: use Cargo workspace for independently reusable or compiled boundaries. Keep deployable binaries thin. An inner crate must not depend on an outer one. Share types only when ownership is clear. Choose crate boundaries based on stability, reuse, build time and deployment, not every entity.

```text
workspace/
  Cargo.toml                 # members, resolver, shared dependency versions/lints
  Cargo.lock                 # commit for reproducible applications
  crates/
    registry-core/           # domain types and invariants, no I/O
    registry-app/            # use cases, ports and application errors
    registry-postgres/       # SQLx pool, mappings, migrations
    registry-http/           # Axum router, DTOs and error mapping
    runtime/                 # separate execution module if justified
  apps/server/               # composition root
  tests/                     # black-box scenarios if root package supports them
```

Single-crate alternative: `src/features/registry/{domain,application,adapters}`, `src/bootstrap.rs`, `src/main.rs`. Use `pub(crate)` and explicit `pub use` as intentional public module boundaries. Rust `mod` controls visibility; directory nesting alone does not enforce inward dependencies.

![Feature modules](../assets/diagrams/modules.svg)

## Layers and data shapes
| Layer | Owns | Must not own |
| --- | --- | --- |
| Domain | Newtypes, enums, invariants, pure state transitions | DB rows, web extractors, Tokio task spawning, provider DTOs |
| Application | Commands, queries, business policy, port traits, UoW intent | SQLx `Pool`/`Transaction`, Axum response, HTTP status |
| Outbound adapters | SQL, mapping, external clients, transaction/retry implementation | Public use-case policy |
| Inbound adapters | Deserialize, authenticate, authorize via use case, protocol response | SQL, state-machine decisions |
| Bootstrap | Config, concrete constructors, runtime, graceful lifecycle | Business logic |

Use owned IDs/newtypes in durable models, borrow when lifetimes are naturally bounded. Prefer `&str` parameters for read-only transient text, owned `String` for data kept beyond the call; avoid forcing `'static` on all APIs. Avoid leaking `Arc`, `Mutex`, borrowed SQL rows, or runtime handles into domain types. Derive `Serialize`/`Deserialize` on boundary DTOs; domain serialization is fine for intentional stable contracts, but not simply to satisfy an ORM. Keep `serde` defaults/versioning explicit.

## Port design and dependency injection
A consumer owns a trait such as `ProfileRepository::upsert(profile) -> Result<SyncOutcome, StoreError>`. Document atomicity, duplicate behavior and error semantics. Return owned domain/application values, not adapter records. Constructor-inject a concrete generic implementation by default. Use trait objects for runtime selection or plugin sets; make thread-safety (`Send + Sync`) explicit only where needed. Native `async fn` in traits can be useful for static dispatch; for runtime polymorphism use an object-safe boxed future or `async_trait`. If an async trait must be called from a spawned future, specify Send future bounds rather than assuming all implementations are Send. Avoid a trait for every struct; closures, pure functions or direct concrete dependencies can be sufficient inside one module.

## Composition and module API
Use Axum `State<Arc<AppState>>` in the inbound adapter or thin handlers, wiring `AppState` in bootstrap. Put `tower` middleware at protocol boundary for auth integration, request ID, limits, tracing, timeouts; keep semantic authorization in application. Reuse `reqwest::Client` and `sqlx::PgPool` in adapters. Prefer typed config with validation, no global mutable singleton or secret literals. Cross-feature calls use a public use-case API or explicit events; no cross-feature private imports or table writes.

## Persistence and read models
For PostgreSQL, SQLx provides explicit queries and optional checked query macros. `sqlx::query!` needs a matching schema or offline metadata at build time; configure CI accordingly. Diesel or SeaORM may fit existing projects; do not replace a working adapter merely for style. For complex read paths, project directly into an application-owned read model; no requirement to hydrate every entity. Apply atomic database invariants in adapters while defining them in use-case contracts.

## Enforce architecture
Use Cargo dependency direction to prevent forbidden crate dependencies. In CI, inspect `cargo metadata --format-version 1` and assert workspace edges against an explicit allowlist; consider target-specific dependencies and feature activation. For a single crate, use visibility plus a reviewed dependency checker/architecture tests (do not rely on regex alone for all imports). Avoid cycles, broad re-exports and `pub` by default. Avoid enabling all features if combinations are intentionally mutually exclusive: test supported feature matrix and `--no-default-features` where relevant. Verify MSRV and supported targets.

Official references: [Rust Book](https://doc.rust-lang.org/book/), [Cargo workspaces](https://doc.rust-lang.org/cargo/reference/workspaces.html), [Axum](https://docs.rs/axum/), [SQLx](https://docs.rs/sqlx/).
