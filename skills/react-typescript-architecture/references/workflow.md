# Worked review of a tenant switch

A profile list loads tenant A, then the user navigates to tenant B. A test that checks only the settled B screen misses a transient disclosure of A's rows.

## Trace ownership across the transition

| Moment | Expected screen | Owner |
| --- | --- | --- |
| A has loaded | A's rows and local filter | A's query key and the feature component |
| Route switches to B while B is pending | Loading state for B or authorized data already cached for B | Route identity selects the cache entry |
| A's slow response settles | The visible list still belongs to B | The request/result remains associated with A's key |
| B fails on first load | Recoverable error for B | Feature handles the query error and retry |

Include the data's authorization scope in the query key. Inspect placeholder-data and cache hydration policies as well as the key itself. Keeping previous data across an identity boundary can render the wrong rows even with distinct keys. The server must authorize the requested tenant on each request. In SSR, allocate request-scoped cache state for private data.

## Verify through the component

Use a fresh query client. Resolve A, switch tenants and hold B's promise open. Assert A's rows disappear during B's loading state, then resolve B and check its rows. For a late-response case, switch while A is still pending and resolve A last. A successful background refresh of the same tenant may legitimately show existing rows. The [component tests](../assets/example/tests/ProfileList.test.tsx) exercise navigation through the rendered UI.
