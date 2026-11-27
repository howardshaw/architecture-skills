# Rust code quality and test engineering

![Testing and gates](../assets/diagrams/testing.svg)

## Code standards
Use supported stable Rust and declared `rust-version` (MSRV), explicit edition, and Cargo.lock for application reproducibility. Centralize workspace versions/features without forcing unused deps. Prefer exhaustive enum matches, private fields + smart constructors, borrowed data when natural, `Result` with meaningful errors. Avoid blanket `Clone`, excessive boxing, overuse of macros, `unsafe` without a narrow documented safety contract, global mutable state, and hidden blocking. Require `// SAFETY:` explanations, tests and review for necessary unsafe blocks; forbid unsafe in pure core where feasible. Avoid `unwrap()`/`expect()` in production failure paths; lint with targeted exceptions and justification. Use `rustfmt` and Clippy. Keep feature flags intentional and do not mix incompatible feature combinations indiscriminately.

| Level | Tools | Required behavior |
| --- | --- | --- |
| Unit | `#[test]`, `#[tokio::test]` | invariants, state transitions, fake ports, errors |
| Property | proptest / quickcheck | serialization, invariants, boundary values, state sequences |
| Integration | Cargo `tests/`, testcontainers, real Postgres/Redis | constraints, migrations, rollback, concurrency |
| Contract | shared test suite for each adapter | same semantic results, cancellation, idempotency |
| API/E2E | tower ServiceExt, real HTTP, CLI assert_cmd | status/schema/auth and user journeys |
| Concurrency | Tokio test/time, loom, stress/fault | boundedness, task ownership, races, shutdown |
| Performance | criterion, load tool | throughput, tail latency, allocations, queue/pool saturation |
| Security | cargo audit/deny, review, fuzzing | vulnerable deps, parsing, unsafe/tenant boundaries |

Tests should be independent and deterministic. Use isolated DBs/schema namespaces; run real migrations. Mock outbound vendor HTTP using local test servers (wiremock/mockito) instead of real billable calls. Test fake and real repos against same contract. Unit tests must not need network. For async tests inject clock, use `Notify`/barrier and deadline, and verify all tasks join. Test failure before/after commit, invalid state transitions, duplicate retries, stale owners and cancellation. Use `cargo-fuzz` selectively for untrusted parsers. `cargo llvm-cov` can report line coverage; branch coverage support depends on toolchain; never confuse it with mutation/invariant correctness.

## CI template (adapt to feature/target matrix)
```sh
cargo fmt --all -- --check
cargo check --workspace --all-targets --locked
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --workspace --all-targets --locked
cargo test --workspace --doc --locked
cargo llvm-cov --workspace --locked --lcov --output-path lcov.info
cargo audit
# Run cargo deny check if policy/config is adopted.
```
Install external cargo tools at reviewed versions. Do not demand `--locked` where a library intentionally does not track a lockfile without a reproducible CI plan. Test default features, supported combinations, MSRV and required platforms; check SQLx offline schema metadata if used. For coverage define code scope and use tool-compatible threshold flags/CI parser; baseline gaps and avoid generated code exclusions that hide behavior. Add architecture graph checks and API compatibility checks for public crates. Fast PR gates: fmt, check, lint, unit and critical integration; resource-heavy fuzz, performance and live model evaluation can be separate required release or scheduled gates. A failing required check blocks merge.

Review code for borrow and lifetime soundness, error classification, cancellation, blocking, task leaks, resource limits, atomics/locking, idempotency, migration, authorization and test assertion quality. Never claim safety merely because code compiles: logical races, deadlocks and distributed inconsistency remain possible.

References: [Cargo tests](https://doc.rust-lang.org/cargo/commands/cargo-test.html), [Clippy](https://doc.rust-lang.org/clippy/), [cargo-llvm-cov](https://github.com/taiki-e/cargo-llvm-cov), [RustSec](https://rustsec.org/).
