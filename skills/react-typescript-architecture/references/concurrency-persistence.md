# React state ownership, server cache and async interactions

![State and data flow](../assets/diagrams/concurrency.svg)

## State ownership decision table
| State | Owner | Preferred approach |
| --- | --- | --- |
| Text input, open dialog, selection | nearest feature/component | useState/useReducer |
| Derived/filter/sort | computation from source | pure render/selectors, memo only if measured |
| Shareable filters/page/tab | URL | router search params, validated parsing |
| Remote entities | server + query/loader cache | TanStack Query, framework loader/RSC or existing equivalent |
| Complex form draft | feature/form | native controls or React Hook Form with schema |
| Shared client UI/session preferences | nearest provider/store | context, Zustand/Redux Toolkit only where justified |
| Auth/authorization | server authority | server session, minimal client view; not browser local state as authority |

Don't mirror props or query data into state just to filter or display. If a draft must diverge from server state, explicitly model initialization, dirty flag, conflicts and reset rules. Prefer immutable updates and stable IDs, not array index keys for reorderable items. Effects synchronize external systems (subscription, imperative API), not derived values or actions triggered by clicks. Cleanup subscriptions, timers and event listeners; account for React Strict Mode setup/cleanup replay. Use event handlers for side effects from user actions. Don't suppress exhaustive-deps lint to hide stale closures.

## Query and mutation lifecycle
Use one query/cache owner per resource. Include tenant/user identity where needed, resource ID, filters and pagination in canonical keys; avoid leaking cache across users/tenants. On logout/switch, cancel/remove or isolate prior private queries, reset drafts and close streams. Query function receives `signal`, forwards it to fetch. Aborts are cooperative; additionally fence stale results (identity/generation) where adapter cannot cancel. Avoid `useEffect` fetch waterfalls; framework loader/RSC or query library deduplicates when configured. Choose staleTime, GC, retry, polling and invalidation based on freshness/cost needs; do not assume defaults or retry everything.

For mutations: validate input, permission checks on server, disable duplicate submission while pending where appropriate. Use idempotency keys for side-effecting retry and server version/CAS for conflict. UI cancellation does not undo committed writes. Pessimistic default for destructive operations; optimistic updates only if reversible and reconciliation is defined. Snapshot/rollback per affected query; concurrent optimistic mutations can overwrite each other, so serialize per entity or use mutation-specific patches. Invalidate precise keys on success, handle returned canonical version, avoid blanket invalidate-all. Preserve draft after error. Do not persist sensitive tokens, PII or large query caches to localStorage; browser persistence only for safe preferences with versioning/migration.

## Concurrent UI and long-running tasks
Use `startTransition`/`useDeferredValue` for expensive non-urgent rendering, not as network cancellation or mutual exclusion. Debounce input when appropriate (cleanup and stable key). For streamed data, server remains authoritative; use sequence IDs, dedupe/reconnect, cap in-memory buffer, stop on unmount or tenant switch, coalesce frequent updates. Keep cancellation of a client subscription distinct from stopping a server run. Route changes should not let stale results update new route state. Prefer virtualization for large trace tables after measuring; preserve accessibility and keyboard navigation. Use Web Workers for heavy parsing or compute when justified, not on every render.

## Next.js data ownership
For server-rendered reads use Server Components/loader and explicit cache policy; for interactive live data, query client can own refreshed state. If hydrating query cache, align keys, stale time and authorization, create isolated server-side QueryClient per request, avoid sending secret data. Server mutation revalidation plus client invalidation should have a documented owner. Never use cross-user static cache for private data. Streaming/Suspense is rendering coordination, not transactional durability.

## Verify
Use controlled delayed promises/MSW to test out-of-order results, filter changes, tenant switch, abort, duplicate submit, concurrent mutations, conflict and retry. Test Strict Mode cleanup, keyboard accessibility, optimistic rollback, unmount and reconnection. Avoid timing-only sleep. Inspect query cache and network only as needed; assert visible behavior. Measure Web Vitals and memory under long streaming sessions.

References: [React effect guidance](https://react.dev/learn/you-might-not-need-an-effect), [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview), [React state](https://react.dev/learn/choosing-the-state-structure).
