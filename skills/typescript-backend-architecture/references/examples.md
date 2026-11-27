# TypeScript Backend Agent Profile Sync

The [standalone example](../assets/example/package.json) uses strict TypeScript and Node's built-in runtime; no framework or external runtime dependencies. It contains a runtime validator, domain type, application-owned port, in-memory adapter, transport error mapper and executable behavior tests. It uses a tiny assertion runner to stay dependency-free; use Vitest/Jest/Node test runner for production.

```sh
cd assets/example
npm ci
npm run typecheck
npm test
# Or with a compatible global tsc, no npm network needed:
tsc -p tsconfig.json && node dist/tests/contract.test.js
```

Contract: insert at version 1, same revision no-op, distinct revision increments, invalid input rejected, pre-aborted calls do not write, and a later abort preserves a completed write’s outcome. The in-memory adapter performs its mutation synchronously on one event loop; it does not prove cross-process concurrency. No stale-revision rejection or authorization is implemented in this minimal sample. The transport mapper returns `undefined` for cancellation, not a fabricated HTTP status; the real adapter owns socket state and cancellation/deadline distinction.

## Illustrative Fastify adapter (not compiled here)
Define schema and authenticated context in inbound adapter. Use a route handler with `await service.execute(request.body, requestSignal)`, response serialization and centralized `setErrorHandler`. Establish request cancellation from appropriate request/response lifecycle (disconnect, deadline and shutdown); clean listeners after completion. Never assume `request.raw` close means every operation must be aborted; inspect actual lifecycle and version. Use server-owned tenant/actor and enforce authorization in use case. Do not cast an unvalidated body to Profile. Add request ID at boundary; use schema validation and safe response mapping.

## Illustrative PostgreSQL adapter
```sql
INSERT INTO agent_profiles(id, revision, version)
VALUES ($1, $2, 1)
ON CONFLICT(id) DO UPDATE SET
  version = agent_profiles.version + CASE
    WHEN agent_profiles.revision IS DISTINCT FROM EXCLUDED.revision THEN 1 ELSE 0 END,
  revision = EXCLUDED.revision
RETURNING version;
```

Use parameterized queries and stable constraints. This only returns version; it does not implement the `changed` result by itself. If port requires `changed`, use a supported atomic old/new result or correctly locked transaction with insert-race handling. Never infer from a stale pre-read. For bigint versions beyond JS safe integer, choose bigint/string wire contract and runtime parse. Use migration with NOT NULL/positive version/unique key. Scope by tenant where applicable. Translate known constraint errors and document whether driver supports AbortSignal. If commit outcome is unknown, reconcile via idempotency key instead of unsafe retry.

For full production use, write Testcontainers contract tests for real database, cancellation and actual concurrent updates, API tests against real framework, authorization, migrations, and worker lifecycle. Framework/DB code here is reference guidance, not a verified integration.
