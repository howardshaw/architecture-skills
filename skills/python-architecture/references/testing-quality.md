# Python: engineering constraints, testing and CI

![Test and enforcement layers](../assets/diagrams/testing.svg)

## Code constraints

- Respect the Python support range in pyproject.toml. Prefer uv with a committed lockfile for applications, or preserve the existing reproducible toolchain. Pin CI tools; use a frozen/locked environment. Use Ruff formatting, lint and import sorting with repository-specific rules. Avoid gratuitous dependency churn.
- Annotate public interfaces and core logic. Use Pyright or mypy (one well-configured checker is enough), stricter rules in domain/application, and minimize `Any`, unchecked casts, broad ignores and untyped decorators. Use `Protocol`, generics, `TypedDict` or dataclasses where contracts benefit. Type annotations do not validate untrusted runtime inputs.
- Prefer explicit names, small cohesive functions and modules, constructor injection and composition. No mutable default arguments, import-time network I/O, uncontrolled mutable global state or hidden ORM queries. Use Pydantic at external boundaries and explicit domain validation. Avoid catch-all utility packages, unnecessary abstract bases and speculative layers.
- Use context managers and explicit task/resource ownership. Keep async code nonblocking, propagate cancellation and avoid bare except clauses. Use `raise ... from` for translation; do not use `assert` for production input validation.
- Parameterize database queries, keep credentials in configuration, enforce tenant ownership and authorization in use cases, and redact logs/traces. Use structured logs, trace/request IDs, OpenTelemetry at appropriate execution boundaries, bounded metric cardinality and health/readiness checks where applicable.

## Test strategy

| Tier | What to test | Dependencies / technique |
|---|---|---|
| Unit | Domain invariants, use cases, failures, state machines | pytest, parametrization, lightweight fakes, injected clock |
| Async unit | Timeout, cancellation, task ownership | pytest-asyncio or AnyIO matching project, Events/barriers |
| Contract | Same behavior across port implementations | Shared parametrized suite, API/OpenAPI checks (Schemathesis optional) |
| Integration | SQL constraints, migrations, transactions, queues | Testcontainers or isolated real PostgreSQL/Redis |
| API / E2E | Public schema, authz, exception mapping, critical journeys | HTTPX ASGI transport; live service for E2E |
| Regression | Reproduce defect and protect compatibility | Failing-first or characterization test |
| Property | Invariants, parsers, state transitions | Hypothesis, reproducible examples |
| Reliability / performance | Saturation, faults, latency, task cleanup | Locust/k6, controlled dependency faults, representative load |
| Security | Isolation, authz, injection, data leakage | Negative tests, pip-audit, optional Bandit or equivalent |

Use scoped fixtures, factories, temporary directories, deterministic time and explicit teardown. Make tests order-independent. Avoid arbitrary sleeps and uncontrolled live LLM/network calls. Use pytest-asyncio modes and event loop fixture scopes compatible with the installed version. For HTTPX ASGI tests, arrange application lifespan explicitly when startup/shutdown initializes resources; ASGITransport does not itself run lifespan. Use real PostgreSQL for PostgreSQL-specific concurrency/SQL behavior, not SQLite. Verify commit/rollback and actual persisted values. Test migrations from supported prior schemas as well as clean install. For a known defect, confirm the regression test fails without the fix when feasible.

Repository contract coverage includes missing records, initial version, same/distinct revision behavior, concurrent writes with separate sessions, rollback and constraint translation; stale sequence rejection if required. For async tests, coordinate deterministic Events rather than sleeps, apply a test-level timeout to detect hangs, and assert cleanup/cancellation. Do not assume a fake provides real DB transactional guarantees.

## CI quality gate blueprint

Example for a project managed by uv with development tools installed and explicit pytest markers; adapt commands and markers to the actual project:

```bash
uv sync --locked
uv run --no-sync ruff format --check .
uv run --no-sync ruff check .
uv run --no-sync pyright
uv run --no-sync lint-imports
uv run --no-sync pytest -m 'not integration and not e2e' --cov=platform_app --cov-branch --cov-report=term-missing --cov-report=xml --cov-fail-under=80
# Separate job with real PostgreSQL/Redis/container environment:
uv run --no-sync pytest -m 'integration or e2e'
uv run --no-sync pip-audit
```

Ensure tools are installed in the appropriate dependency groups; register markers in pyproject.toml and enforce strict markers. If contract tests require infrastructure, mark them accordingly. Use mypy instead of Pyright if the repo already uses it. Add Alembic migration tests and lockfile consistency checks, and ensure integration job actually starts the required dependencies. Audit the locked/runtime dependency set using the scanner's supported options; a dev environment scan alone may not match production. Avoid pulling new dependencies just to run checks. Set explicit quality gates in CI; avoid making the integration test suite optional for changes that touch persistent state. Separate heavy load/eval suites as appropriate but document release policy.

## Coverage policy

Choose thresholds against a measured baseline and the risk of the changed code. Report branch coverage and exercise failure branches/invariants. With `--cov-branch`, coverage.py's combined line/branch total is not the same as statement-only coverage. The example threshold above applies to the combined total; if enforcing separate statement thresholds, derive them from `coverage json` summary data (covered_lines / num_statements) and implement explicit per-scope checks. Define source scope, exclusions and whether integration is included. Combine coverage only across compatible data sets. Baseline lower existing coverage and ratchet it without unjustified regressions. Do not use excludes, trivial assertions, excessive mocks or weakened tests to manufacture a target percentage.

## Independent review

Review types, public contracts, exception flow, resource ownership and data integrity. Confirm tests detect realistic faults, not only execution. Report actual verification commands, results and scope, any missing services, failed tests and residual risks. See the [worked review](workflow.md).

References: [pytest](https://docs.pytest.org/), [pytest-asyncio](https://pytest-asyncio.readthedocs.io/), [coverage.py](https://coverage.readthedocs.io/), [Ruff](https://docs.astral.sh/ruff/), [uv](https://docs.astral.sh/uv/), [Hypothesis](https://hypothesis.readthedocs.io/), [Testcontainers Python](https://testcontainers-python.readthedocs.io/).
