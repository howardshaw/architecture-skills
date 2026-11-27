# React Profile Console example

The [example project](../assets/example/package.json) separates pure feature model, API port and adapter, React UI, and composition root. It illustrates strict response validation, derived search (no redundant effect), tenant-scoped query key, TanStack Query request/refresh/error state, safe retry and accessible labels. The sample uses a demo fake provider for local development; a `fetch` adapter is included for reference. It is read-only: mutations, authorization, SSE, production routing and full tenant logout/cache cleanup are described in the other references, not implemented here. The API must enforce tenant access independently; client-scoped keys alone are not a security boundary.

## Dependency-free core test
```sh
cd assets/example
tsc -p tsconfig.core.json
node dist-core/tests/core.test.js
```

With compatible TypeScript installed, this verifies five model cases (parse, filter, tenant key, invalid response, safe message), without React packages. It does NOT verify rendered UI. Install the example dependencies to run actual component tests/build:

```sh
npm ci
npm run typecheck
npm run test:component
npm run build
npm run dev
```

The example includes a lockfile for the compiler, React libraries and test tools. Component tests use React Testing Library, user-event and a fresh QueryClient, verifying filtering, retry after failure, tenant isolation during loading and late completion of the previous request. For production, add MSW with real HTTP shape, mutation tests, abort/out-of-order responses, permission, keyboard/axe and Playwright. Build/component test requires npm packages; do not claim it passed if only pure model test ran.

## Composition and ownership
- `src/model/profile.ts`: typed domain/view data, parsing, query key, pure selector and safe error mapping.
- `src/api.ts`: consumer-facing `ProfilesApi`, fetch implementation, validated response; never expose raw error body.
- `src/ProfileList.tsx`: local filter state, query cache owns remote data; rendering derives results; status/error/empty/retry UI.
- `src/main.tsx`: provider and application assembly; fake data only.

For a Next.js route, initial server read may be owned by a Server Component with explicit caching/auth policy. A client feature can own interactive updates; pass only serialized authorized DTOs. If hydrating TanStack Query, scope cache per request/tenant. For a mutation, define backend idempotency/CAS, disable duplicate submit, preserve draft on conflict, invalidate correct query on success. Do not combine duplicate server/client fetch ownership accidentally. See [state ownership](concurrency-persistence.md) and [Agent UI](agent-ui.md).
