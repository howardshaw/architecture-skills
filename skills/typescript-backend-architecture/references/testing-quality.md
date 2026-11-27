# TypeScript backend tests and engineering standards

![Testing and quality gates](../assets/diagrams/testing.svg)

## Type and code standards
Use supported Node LTS and pinned package manager/lockfile (`pnpm install --frozen-lockfile` or `npm ci` once lock exists). Match runtime, build tool and TS module resolution; ESM/CJS strategy explicit. Enable strict type checks, exact optional/null semantics, `unknown` at input boundaries, exhaustiveness with `never`, readonly data where sensible. No blanket `any`, `@ts-ignore`, unsafe casts, `!`, or implicit promises. Narrow exceptions with comments and targeted tests. Do not use decorators/ORM for domain invariants. Avoid broad barrels, giant service files, god objects, shared mutable globals. Use ESLint with typescript-eslint (including no-floating-promises/no-misused-promises) or equivalent type-aware gates, Prettier/Biome as appropriate, and dependency rules. Biome formatting/lint alone is not a substitute for `tsc --noEmit` or equivalent typed checking.

| Layer | Approach |
| --- | --- |
| Unit | Vitest/Jest or Node test runner; pure domain/use cases, fake ports, success/failure |
| Integration | Testcontainers, real Postgres/Redis, migrated schema, HTTP stub service |
| Contract | common port tests; schema/consumer contracts (OpenAPI/Pact as appropriate) |
| API/E2E | Fastify inject, Supertest or actual listener; critical public workflows |
| Property | fast-check for invariants, serialization, state transitions |
| Concurrency | controlled promises, barriers, real concurrent DB writes and queue replay |
| Reliability/load | k6/Artillery, fault proxy, shutdown tests and pool limits |
| Security | auth/tenant boundaries, SSRF/injection checks, dependency audit, secret scanning |

Prefer deterministic fake repositories, clocks, ID sources and model providers in unit tests. Test real DB constraints/transactions with actual migrations; SQLite is not a drop-in proof of PostgreSQL semantics. Use schema validation for unknown external data; test malformed bodies, omissions vs null, non-JSON, big numbers, unknown enums and version compatibility. Use mock HTTP server/MSW for network contracts; don't assert private method invocations except where interaction itself is contract. Test errors, timeout, abort and ambiguous outcomes. Avoid arbitrary sleeps, tests against real billable APIs by default, shared mutable fixtures and snapshot-only assertions. Report the baseline and untested branches for the changed use case.

## CI example (define actual scripts)
```sh
pnpm install --frozen-lockfile
pnpm run format:check
pnpm run lint
pnpm run typecheck            # tsc --noEmit or project builds
pnpm run architecture:check   # dependency-cruiser/ESLint boundaries
pnpm run test:unit
pnpm run test:integration
pnpm run test:contract
pnpm run test:e2e
pnpm run test:coverage
pnpm run build
pnpm audit --audit-level high
```
Use appropriate audit failure policy, reviewed exceptions and expiry. Commands are examples, not claimed existing scripts. CI should use pinned Node/package manager, lockfile and reproducible DB service/container versions. Check migration apply from supported prior schema, rollback strategy, API compatibility and generated code consistency. Run fast PR checks and critical integration tests, scheduled performance/security/chaos and live-model eval where required. Block merge on failed required checks; don't silently skip flaky tests or broaden exclusions. Expose exact local commands and results.

Review promise ownership, AbortSignal propagation, async context, auth, tenant filters, query parameterization, transactional semantics, error mapping, and test assertions. Capture structured logs and OTel tracing at boundaries; avoid secret/PII/prompts in logs and high-cardinality metrics. Define SLOs and benchmark real critical paths.

References: [Vitest](https://vitest.dev/), [typescript-eslint](https://typescript-eslint.io/), [Testcontainers Node](https://node.testcontainers.org/), [dependency-cruiser](https://github.com/sverweij/dependency-cruiser).
