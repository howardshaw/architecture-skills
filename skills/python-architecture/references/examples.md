# Python example: Agent Profile Sync

## Use-case contract

Insert a profile if absent. Replace an existing profile and increment configuration version only when revision changes; the illustrative SQLAlchemy adapter also tracks configuration change time. Verification status may change without a configuration revision. Decide explicitly whether revision includes status and whether stale source updates must be rejected.

The runnable standard-library demo in `assets/example/` uses an asynchronous in-memory adapter to exercise ports and use-case behavior. It is not a real SQLAlchemy/Redis implementation. From the skill directory:

```bash
cd assets/example
python -m unittest discover -v
```

The example uses dataclasses, Protocol, constructor injection, typed exceptions and an async lock, with unit tests for validity, same/different revisions, error chaining, concurrent updates and cancellation. The lock is local to one event loop, not a distributed lock. The example deliberately avoids external dependencies; adapt the tests to pytest/pytest-asyncio in production.

The A → B → A test records three accepted configuration versions. Replaying old content after another change counts as a new transition under this contract. Use an expected version or source sequence when writers must reject stale input.

## PostgreSQL adapter (illustrative)

Use SQLAlchemy 2.x Core or ORM with an injected AsyncSession, bound to a use-case-level Unit of Work. Atomic SQL is useful for concurrency-sensitive invariants. Assume id is unique, version defaults to 1, updated_at defaults to a database timestamp, and spec is JSONB. Match the existing schema and nullability.

```python
from sqlalchemy import case, func
from sqlalchemy.dialects.postgresql import insert

async def upsert(self, profile, revision):
    table = agent_profiles  # SQLAlchemy Table defined by the adapter
    stmt = insert(table).values(
        id=profile.id, revision=revision,
        target_kind=profile.target_kind, transport=profile.transport,
        verification_status=profile.verification_status,
        spec=profile_to_json_dict(profile),
    )
    changed = table.c.revision.is_distinct_from(stmt.excluded.revision)
    stmt = stmt.on_conflict_do_update(
        index_elements=[table.c.id],
        set_={
            "revision": stmt.excluded.revision,
            "target_kind": stmt.excluded.target_kind,
            "transport": stmt.excluded.transport,
            "verification_status": stmt.excluded.verification_status,
            "spec": stmt.excluded.spec,
            "version": table.c.version + case((changed, 1), else_=0),
            "updated_at": case((changed, func.now()), else_=table.c.updated_at),
        },
    )
    await self.session.execute(stmt)
```

`agent_profiles`, `profile_to_json_dict`, profile fields and error translation must be defined for the actual schema; the standalone demo has a smaller model. Do not add `commit` inside this repository. The Unit of Work owns commit/rollback and classifies failures from execute/flush/commit. If the adapter translates errors earlier, preserve the cause and ensure rollback still happens. Do not reuse one session across concurrent tasks. Avoid adding a pre-read and Python-side version increment that can lose updates.

Skip a no-op update only if all relevant columns are compared and the return contract accounts for rows skipped. A content hash is not an ordering mechanism; add source sequence or CAS where necessary. Do not hold a transaction open while invoking an LLM or external tool.

## Verification before merging

Add real PostgreSQL tests: insert, same revision, changed revision, verification status update without version change, concurrent distinct revisions with separate sessions, rollback, constraint translation, commit failure and migrations. Assert stored rows and version/timestamps after commit. Add public endpoint error-mapping tests and async lifecycle tests. Fakes establish the application contract but do not prove SQL behavior.
