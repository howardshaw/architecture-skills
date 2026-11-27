# Frontend errors, safe rendering and recovery

![Error ownership](../assets/diagrams/errors.svg)

Differentiate failure sources: API transport (network, malformed response, HTTP), expected domain errors (validation, conflict, auth), unexpected render errors, cancellation/stale results. Define a normalized error contract at shared API boundary; preserve original cause for diagnostic telemetry only. Do not trust arbitrary JSON or display raw backend error strings, stack traces, internal SQL, prompts or tokens. UI should map stable code/status to safe localized messages. Validate response body even on successful status. Preserve field errors for forms when schema supports them; focus first invalid field and associate message through aria-describedby.

| Condition | UX decision |
| --- | --- |
| Initial loading | skeleton/status with meaningful label, no false empty state |
| Empty data | explain empty result, action if permitted |
| Network/503 | retry action, safe message; show previous authorized data if valid |
| 401 | reauthenticate according to auth flow, avoid infinite redirect |
| 403/404 | explicit access/missing state, do not leak resource existence if policy hides it |
| 409 | refresh/reconcile with latest version, preserve user edits |
| 422/400 | field-level feedback when safe; no toast-only form errors |
| 429 | respect retry guidance; avoid automatic storms |
| Cancelled/stale | suppress user-facing error when intentional; discard stale completion |
| Unexpected render failure | nearest error boundary with safe recovery/reset |

React Error Boundaries catch render/lifecycle errors in descendants, not arbitrary async promises, event handlers, server rendering errors, or errors in the boundary itself. Handle async errors at request/mutation ownership (query state or event handler); route frameworks may provide their own boundary conventions. Do not wrap every component in `try/catch`; deliberate boundary placement keeps unaffected regions usable. Preserve form input across failure, don't show success until committed response or explicit optimistic pending state. Distinguish initial failure from background revalidation failure when displaying cached data. Use error telemetry with trace/request ID and redaction. Use toasts sparingly; critical failures need persistent inline recovery. Do not retry unauthorized, validation or non-idempotent mutations blindly.

## Typed contract illustration
```ts
type UiFailure =
  | { kind: 'validation'; fields: Readonly<Record<string, string>> }
  | { kind: 'conflict'; message: string }
  | { kind: 'unavailable'; retryable: boolean }
  | { kind: 'unexpected'; requestId?: string };
```
Prefer discriminated unions for finite UI states; keep initial/loading/error/success mutually coherent rather than many independent booleans that allow impossible combinations. Query libraries already represent request state; derive view state, don't duplicate it. Error boundary and query retry should not fight each other. Abort fetch on unmount when supported; cancellation isn't a server rollback.

## Verify
Test malformed and non-JSON response, network failure, unauthorized/tenant switch, validation, conflict, retry success, stale request and no duplicate mutation. Test Error Boundary fallback with a throwing child, and event/async errors separately. Validate accessible live regions and focus restoration; never render user/LLM output using unsafe HTML unless sanitized through a reviewed policy. For Markdown/link output block dangerous schemes, no script execution. Avoid secret leakage in browser logs and telemetry.

References: [React error boundary](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary), [Fetch](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API).
