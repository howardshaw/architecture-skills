# React + TypeScript architecture: composition and feature ownership

![Frontend dependency direction](../assets/diagrams/layers.svg)

## Choose the platform first
- Vite + React for client-side internal tools, dashboards and SPA with a separate API. Use React Router or existing router; do not add SSR without need.
- Next.js App Router for server rendering, streaming/RSC, public web, server-backed data and integrated routing. Use existing router conventions; no migration solely for style.
- React Native/Electron have different runtime and permission boundaries; adapt explicitly. Electron renderer has no privileged Node access by default; preload exports narrow validated IPC, main owns privileged operations.

Prefer feature-first, composition-oriented architecture. Avoid copying the backend domain/repository/service pattern into every component. Add a feature model for real UI/business policies, not for every form field. Small apps may use only app/features/shared. Large apps may introduce optional entity or widget slices with directed imports.

```text
src/
  app/                       # providers, route composition, layouts, global styles
  routes/                    # Vite route adapters; Next app/ is filesystem routes
  features/
    agent-profiles/
      api/{client.ts,queries.ts,mutations.ts}
      model/{schema.ts,types.ts,selectors.ts}
      ui/{ProfileList.tsx,ProfileEditor.tsx}
      index.ts               # intentional public API
    session-console/ ...
    trace-explorer/ ...
  entities/                  # optional stable cross-feature concepts
  shared/
    ui/                      # accessible design-system primitives
    api/                     # HTTP transport, error/response parsing
    lib/                     # generic focused utilities
    config/                  # client-safe configuration
  server/                    # Next-only server adapters; never client-imported
```

![Feature module structure](../assets/diagrams/modules.svg)

Dependency rule: app/routes -> features -> optional entities -> shared. Features can use shared directly; shared never imports product features. Avoid cross-feature private imports; compose features in routes or expose a narrow public contract. Do not allow bidirectional feature dependencies. Enforce aliases/reexports/type imports using ESLint/dependency-cruiser; add server-only/client-only checks and package exports when appropriate. Do not force global FSD hierarchy when a few modules are enough. Keep components cohesive, render pure; reuse through composition, not generic UI factories.

## Component/API boundaries
- Route: URL params, data loader, layout, composition, route-level error/loading state.
- Feature: workflow, form state, query/mutation keys and API adapter, business-specific UI.
- Model: pure functions, view models, validation and discriminated UI states. Separate server DTOs from presentation model if semantics differ.
- Shared UI: accessible primitives, tokens, visual states; no network/business assumptions. Use Tailwind/design-system conventions where present, consistent spacing/typography/dark mode; no arbitrary ad hoc tokens unless necessary.
- API: validated response DTOs, typed semantic errors, cancellation; no raw `fetch` scattered through presentational components. Runtime parse untrusted data using schema/guard; generated TS types do not validate JSON.

## Next.js server/client split
Server Components are default for app routes; use client components only where state, events, effects or browser APIs require them. Keep `'use client'` boundary narrow; everything imported into that graph must be client-safe. Use server-only modules for secrets and privileged API/database access. Data passed to client is intentionally serializable and minimized; never pass secret-bearing models. Server Actions and route handlers authenticate/authorize and validate independently (including tenant scope, CSRF/origin considerations and idempotency where needed). Hidden UI controls are not security. Be explicit about caching/revalidation and per-user isolation; check actual framework version behavior instead of assuming fetch is cached. Avoid duplicate caching of the same resource in RSC and query client unless hydration/invalidation contract is defined. Route error/loading boundaries, Suspense and streaming must reflect real UX semantics. For domain-heavy BFF or API, apply backend skill to server application logic; do not import server-only SDKs from client features.

## Accessibility and visual behavior
Use semantic HTML, label inputs, native controls when feasible, accessible names, keyboard/focus order, error descriptions, visible focus and contrast (WCAG 2.2 AA as a target). Modal focus trap/return, escape behavior and meaningful headings. Responsive content with explicit overflow/empty states. Do not make `div` clickable without equivalent semantics. Status announcements should be useful, not narrate every streamed token. Verify keyboard and screen reader behavior; automated axe catches only a subset.

References: [React composition and state](https://react.dev/learn), [Next Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components), [WCAG](https://www.w3.org/TR/WCAG22/).
