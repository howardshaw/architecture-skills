# Worked review of a concurrent write

A handler reads a profile version, increments it in Go and calls Save. Two syncs for the same ID can both read version 4 and store version 5. A race-detector run can pass because the conflicting state lives in the database.

## Establish the contract

Ask what counts as a change. In the [example](examples.md), a different configuration increments the version while a verification-status update can keep it unchanged. Identical content can recur later. A caller that must reject stale writes needs a source sequence or an expected version in addition to revision equality.

## Change one call path

1. Record the handler's existing success and error responses. Keep its callers and DTOs stable.
2. Give the consuming use case one atomic upsert operation. The adapter owns the SQL and maps recognized driver errors to classifications the handler already understands.
3. Implement the write using a unique key and an atomic update or an expected-version comparison. If zero rows match a comparison, translate that outcome according to the conflict contract.
4. Test two independent writers with distinct revisions. Start them together, wait for both calls and read the committed row from another connection. Assert both accepted changes are represented in its version.

The [memory adapter](../assets/example/infrastructure/memory/store.go) illustrates the shape of the port. Its mutex covers one process. For a review-only request, report the competing operations, the lost increment and a database-level test that would expose it.
