# Worked review of a worker retry

A queue worker writes a profile and acknowledges the message. It uses Promise.race with a timeout and retries immediately on timeout. The driver can finish the original write after the deadline while the broker delivers the same message again.

## Trace the possible outcomes

| Failure point | What the worker can know | Recovery |
| --- | --- | --- |
| Validation fails before a write | The payload cannot satisfy the contract | Record a terminal outcome using the queue's invalid-message policy. |
| A transaction rolls back | None of its writes committed | Retry only a classified transient failure within the worker's budget. |
| The commit reply or queue acknowledgement is lost | The change may already be durable | Look up the stable operation ID and return its recorded outcome, or execute an atomic deduplication check with the write. |

A profile revision identifies content. Replaying revision A after revision B can restore stale data even when two consecutive A writes are idempotent. Decide whether ordering matters. Use an expected version or source sequence for stale deliveries.

## Verify one vertical slice

Keep the queue envelope and acknowledgement timing observable. Deliver one message twice, lose the first acknowledgement, and check the durable effect and returned version. Deliver an older message after a newer one and assert the chosen ordering policy. In a review, identify the exact await separating commit and acknowledgement. In an implementation, cover that interval with an adapter-level test. The [memory sample](examples.md) demonstrates consecutive revision handling in one Node process.
