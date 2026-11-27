# Worked review of an atomic batch

A FastAPI endpoint opens a transaction, shares its AsyncSession across tasks in `asyncio.gather`, then returns ORM rows for serialization after the session closes. First establish whether the batch promises all-or-nothing success or allows partial success. The session and response contracts depend on that answer.

| Required behavior | Ownership and evidence |
| --- | --- |
| Every row commits together | One task owns one session and transaction. Use set-based SQL or sequential writes on that session. Fail the second write and read back from a fresh session to verify rollback of the first. |
| Each item completes independently | Give each concurrent worker a session and transaction, bound concurrency and define per-item outcomes. Test one failed item alongside a successful item. Retrying a partial batch requires a per-item replay policy. |

Perform independent remote reads before opening a transaction when the contract permits it. If a decision depends on current database state, recheck the condition inside the write. Map rows to fully populated response values before the session closes. Return success after the transaction manager exits successfully.

## Preserve the caller

Use the endpoint's real envelope, ordering and documented error status as characterization cases. Force the failure at flush or commit as well as inside the handler. For a cancellation case, synchronize on the operation starting, cancel its owning task, and observe cleanup. The [async sample tests](../assets/example/tests/test_sync.py) show this coordination. Add an integration case with the actual database for any claim about rollback or constraints.
