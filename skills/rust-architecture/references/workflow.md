# Worked review of a detached worker

A Tokio handler starts a worker, then waits on `timeout(budget, handle)`. When the timeout expires, the owned JoinHandle is dropped. The caller sees a timeout while the task may still perform a write.

## Decide who owns completion

- **Request-scoped read.** Await the read directly if it can be cancelled by dropping the future. For spawned work, retain its handle and define cancellation and joining. A common pattern waits on `&mut handle` with a timeout, then aborts on timeout and awaits the handle to observe termination. Check cancellation safety at every suspension point.
- **Accepted background job.** Return an operation ID after durable acceptance. A supervisor owns the worker and its shutdown policy. Let a later request read the outcome. Make retries safe if the response to the original request was lost.

Aborting an async task becomes effective at a yield point. A blocking task that has already started needs its own cooperative stop mechanism. Neither mechanism reverses an external write. If a write may have committed, recover by operation ID or reconcile the result.

## Evidence for the change

Keep the public return type and existing error categories unless the caller contract changes. Synchronize the test on worker start. For a request-scoped read, trigger the timeout and observe termination before releasing resources. For a durable job, disconnect and recover the recorded job with its ID. Test a shutdown during a write with a real adapter before claiming the database result. The [synchronous sample](examples.md) exercises a separate version invariant.
