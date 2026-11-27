# Go example: Agent Profile Sync

## Use-case contract

Insert a profile if absent. For an existing ID, replace the profile and increment the configuration version only when revision changes; the illustrative SQL also tracks configuration change time. Same revision may still update verification status. Document whether revision includes status and whether source ordering matters. Revision equality alone does not reject stale updates.

The runnable demonstration in `assets/example/` uses a small thread-safe in-memory fake to exercise the use case; it is not a real PostgreSQL implementation. From the skill directory:

```bash
cd assets/example
go test ./... -count=1
go test -race ./... -count=1
```

The demo has domain, application, and memory adapter packages. It validates input, computes a configuration-only revision, calls an injected port, classifies cancellation/errors, and tests same/different revisions, status updates, concurrent behavior and error propagation. Read the code for the exact demo contract. It intentionally omits transport and database dependencies so it can run offline.

The A → B → A test records three accepted configuration versions. Replaying old content after another change counts as a new transition under this contract. Use an expected version or source sequence when writers must reject stale input.

## PostgreSQL adapter (illustrative)

Keep SQL atomic and use type-safe generated parameters if sqlc is available. This version assumes `id` is unique, revision is non-null or compared null-safely, version defaults to 1, updated_at has a database default, and spec is JSONB. Adjust types and migration to the actual database. Here `updated_at` denotes configuration change time, not every mutation.

```sql
-- name: SyncAgentProfile :exec
INSERT INTO agent_profiles
    (id, revision, target_kind, transport, verification_status, spec)
VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (id) DO UPDATE SET
    revision = EXCLUDED.revision,
    target_kind = EXCLUDED.target_kind,
    transport = EXCLUDED.transport,
    verification_status = EXCLUDED.verification_status,
    spec = EXCLUDED.spec,
    version = agent_profiles.version + CASE
        WHEN agent_profiles.revision IS DISTINCT FROM EXCLUDED.revision THEN 1 ELSE 0 END,
    updated_at = CASE
        WHEN agent_profiles.revision IS DISTINCT FROM EXCLUDED.revision THEN now()
        ELSE agent_profiles.updated_at END;
```

For large write volumes, consider a `DO UPDATE ... WHERE` that compares *all* relevant updated values using `IS DISTINCT FROM` to skip no-op writes. If using `RETURNING`, skipped updates return no row; design the return contract accordingly. If older requests can arrive after newer requests, add a source sequence check or expected-version CAS; do not assume content hashes are ordered. Use explicit tests to define ordering and timestamp semantics.

Suggested adapter shape (illustrative; types depend on generated schema):

```go
type ProfileRepository struct { queries *dbsqlc.Queries }

func (r *ProfileRepository) Upsert(ctx context.Context, p domain.Profile, revision string) error {
    spec, err := json.Marshal(p)
    if err != nil {
        return fmt.Errorf("encode profile: %w", application.ErrPersistence)
    }
    err = r.queries.SyncAgentProfile(ctx, dbsqlc.SyncAgentProfileParams{
        ID: p.ID, Revision: revision, TargetKind: p.TargetKind,
        Transport: p.Transport, VerificationStatus: p.VerificationStatus, Spec: spec,
    })
    if err != nil { return classifyDBError(ctx, err) }
    return nil
}
```

`classifyDBError` is a project-specific function; see [errors](errors.md). Preserve redacted diagnostics for serialization errors and classify correctly. `DBTX` (pgx Exec/Query/QueryRow) or `sqlc.WithTx` is an adapter implementation detail, never a port type. Keep `json.Marshal` error handling even if a particular struct currently cannot fail. Map types to the generated schema rather than assuming sqlc field names/types. The demo's simple Profile intentionally differs from this richer illustrative schema.

## Verification before merging

Add real PostgreSQL integration tests: insert, repeated revision, changed revision, same revision status update, duplicate/idempotent sync, rollback, concurrent distinct revisions, constraint errors, migration upgrade and stale writes according to contract. Verify version and updated_at by reading committed rows. A fake or a passing race test alone does not demonstrate PostgreSQL behavior.
