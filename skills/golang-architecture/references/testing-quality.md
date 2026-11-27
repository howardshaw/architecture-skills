# Go: engineering constraints, testing and CI

![Test and enforcement layers](../assets/diagrams/testing.svg)

## Code constraints

- Honor the Go version in go.mod, pin CI tool versions, and commit go.sum. Keep reproducible local commands. Use Go Modules; do not force workspace-wide upgrades in an unrelated refactor.
- `gofmt` all Go code, use `goimports` for standard/third-party/local import grouping per project configuration, `go vet`, and golangci-lint with the pinned major version. Prefer descriptive short package names, idiomatic mixed-case identifiers and doc comments for exported APIs.
- Return errors; avoid panic, unchecked assertions, unchecked errors, global mutable state, hidden I/O in constructors and init functions, and broad use of `any`. Use generics only for real reusable type relationships. Keep constructors explicit; pass interfaces by value rather than pointer-to-interface.
- Minimize exported symbols and dependency surface. Prefer small cohesive functions, early returns, explicit invariants, safe zero values where practical, and composition over inheritance-like embedding. Do not duplicate models or mappers without a semantic reason.
- Context propagates through I/O; use parameterized queries, safe serialization, configuration and secrets at bootstrap. Validate authorization and tenant ownership in use cases; authenticate at inbound boundaries. Redact logs, avoid high-cardinality metric dimensions, instrument request/run boundaries with OpenTelemetry when appropriate.

## Test strategy

| Tier | What to test | Dependencies / technique |
|---|---|---|
| Unit | Domain rules, transitions, use cases, error paths | `testing`, table-driven subtests, small fake ports, injected clock |
| Contract | Port semantics shared by implementations | Reusable suite run against fake and real adapters where meaningful |
| Integration | Real SQL constraints, migrations, transactions, Redis semantics | Testcontainers-Go or isolated services, real DB sessions |
| API / E2E | Public schema, authz, error mapping, critical workflows | `httptest`, actual service and dependencies for E2E |
| Concurrency | Logical races, atomic updates, cancellation, leaks | Barriers/channels, distinct connections, `go test -race` |
| Regression | Reproduce confirmed bug and protect old behavior | Failing-first test or documented characterization |
| Fuzz/property | Parsers, invariants, state machine transitions | `testing.F` with meaningful seed corpus and invariant assertions |
| Performance/reliability | Latency, saturation, recovery, resource usage | benchmarks, controlled load, fault injection, budgets |
| Security | Authz, isolation, injection, redaction | negative API and adapter tests, `govulncheck` |

Design tests around observable behavior. Use deterministic time, controlled randomness, `t.TempDir`, cleanup callbacks and context deadlines. Use `t.Parallel` only with isolated fixtures. Prefer synchronization signals to sleeps. Run integration tests against the same database engine/major version as production when possible; SQLite is not a substitute for PostgreSQL-specific semantics. Do not mock SQL as sole evidence of correctness. Test migrations from supported upgrade baselines as well as clean install.

For repository contract tests, verify missing record semantics, initial version, repeat same revision, distinct revision, concurrent writes, rollback, constraint translation, stale source updates where required and cancellation. Assert data after transactions, not just the absence of an error. Fakes should not imply guarantees that the real adapter lacks.

## CI quality gate blueprint

Use the existing build system and declare exact commands and environment. Example for a project using a build tag `integration` (adapt to actual conventions):

```bash
# Formatting: fail if formatting is required (run from repository root).
test -z "$(gofmt -l .)"
go vet ./...
golangci-lint run
# Architecture check: configured depguard rules or a dedicated architecture test.
go test ./... -count=1 -covermode=atomic -coverprofile=coverage.out
go tool cover -func=coverage.out
go test -race ./... -count=1
govulncheck ./...
# CI job with required PostgreSQL/Redis/container environment:
go test -tags=integration ./... -count=1
```

`go test ./...` covers only tests included in the selected build constraints; do not claim integration coverage unless the integration job runs. Use the real test tags or packages. Add contract/E2E commands, SQL migration verification and `sqlc generate` followed by a scoped clean diff check when applicable. Make architecture checks and critical tests required. Pin tools, verify they are available, and use fail-fast CI shell settings. For changes to persistence or concurrency, require real integration and relevant race tests before merge; run expensive load/eval tests on an appropriate schedule or release gate. Track actual artifact output and exit status.

## Coverage policy

Use the repository’s statement-coverage baseline and identify untested critical paths before choosing thresholds. Use `-coverpkg` when measuring cross-package integration coverage and avoid mixing incompatible profiles. Exclude only justified generated/vendor artifacts consistently; report scope and test tier. Implement a CI threshold check against profile data, not merely `go tool cover` output. Go's built-in statement coverage is not branch coverage; explicitly test meaningful branches, error paths, concurrency and business invariants. Do not artificially inflate coverage or weaken existing assertions.

## Independent review

Review the changed contract, safety and failure semantics, not just the style. Inspect tests for meaningful assertions and ensure they fail under representative broken behavior. Record executed commands, results, actual coverage, known flakes and skipped checks; distinguish a passed check from a check not run. See the [worked review](workflow.md) for an example.

References: [Go testing](https://pkg.go.dev/testing), [race detector](https://go.dev/doc/articles/race_detector), [Go fuzzing](https://go.dev/doc/security/fuzz/), [govulncheck](https://go.dev/doc/security/vuln/), [Testcontainers-Go](https://golang.testcontainers.org/), [golangci-lint](https://golangci-lint.run/).
