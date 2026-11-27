# React + TypeScript quality, accessibility and test strategy

![Frontend test gates](../assets/diagrams/testing.svg)

## Standards
Use strict TypeScript; enable noUncheckedIndexedAccess and exactOptionalPropertyTypes when compatible. `unknown` + validation for API, storage and URL data. Prefer semantic props, named exports/consistent conventions, typed callbacks, discriminated states. No blanket `any`, unsafe non-null assertions, `@ts-ignore`, or disabling hooks rules. Keep components pure, effects with accurate dependencies, no side effects in render. Prefer composition, accessible primitives, tokens, responsive design. Avoid huge catch-all hooks, context providers with all state, excessive memoization and giant component files. Measure actual performance; use React Profiler, browser performance tools, bundle analysis and Web Vitals. Avoid rendering raw HTML/unsafe URLs. Check framework server-only boundary and client bundle for secret exposure. Use pinned package manager and lockfile; adopt ESLint with react-hooks/accessibility and type-aware rules or equivalent; typecheck independently.

| Level | Tools | Focus |
| --- | --- | --- |
| Unit | Vitest/Jest | pure model, parsing, reducers, selectors, policies |
| Component | React Testing Library + user-event | user behavior, semantics, keyboard, forms, errors |
| Integration | MSW, real router/providers | request/response, cache, invalidation, auth, race/recovery |
| Contract | generated OpenAPI/schema tests | backend DTOs, validation and error compatibility |
| E2E | Playwright | real navigation, login/permissions, edit/submit, failure/retry |
| Accessibility | axe-core, keyboard/manual screen reader | names, focus, contrast, landmarks, announcements |
| Visual | Playwright screenshots/Storybook | responsive/dark mode/design tokens, controlled baselines |
| Performance | Lighthouse CI, bundle analyzer, profiler | route JS size, hydration, LCP/INP/CLS, long sessions |

Test by roles/labels/text, not brittle CSS selectors or internal state. Test actual interactions with user-event, await state changes with `findBy`/`waitFor`; do not sleep arbitrary time or mock React internals. Use fresh QueryClient/router/state per test, turn off automatic retries when asserting failure, restore handlers and cleanup. MSW should model network contracts rather than mock hooks wholesale. Exercise loading, empty, success, background refresh, error, retry, validation, duplicate submit, conflict, cancellation, unauthorized and tenant transitions. Test controlled stale requests and optimistic rollback. For Next Server Components use framework-supported integration/E2E when async RSC unit support is limited; do not fake a browser-only renderer to claim server integration. E2E uses isolated seed data and unique tenants; no production creds. Verify real server authorization outside UI tests.

## Accessibility and performance gates
Aim at WCAG 2.2 AA where applicable. Automated axe plus keyboard/manual checks for modal, form, menus, tables and streaming; responsive breakpoints and text zoom. Test focus on error and after closing dialog, visible focus, accessible names, status announcements; avoid excessive live-region updates. Visual tests must stabilize fonts, time, animation and data. Do not blindly update screenshots. Establish budgets per route/device/network (bundle, LCP, INP, CLS, responsiveness); distinguish lab from field metrics and don't invent thresholds without baseline. Test large lists/trace pages and long-running stream memory. Use code splitting, narrow RSC/client boundaries, virtualization and caching only when measured.

## CI template
```sh
pnpm install --frozen-lockfile
pnpm run format:check
pnpm run lint                # hooks, a11y, TS rules
pnpm run typecheck
pnpm run architecture:check
pnpm run test:unit
pnpm run test:component
pnpm run test:integration
pnpm run test:coverage
pnpm run build               # framework prod build, client/server boundary checks
pnpm exec playwright test   # critical journeys, a11y/visual where configured
pnpm audit --audit-level high
```
These names are proposed scripts: adapt existing repo. Choose a coverage threshold using the existing baseline and identify untested transitions. Report branches and scope. Do not inflate coverage with shallow rendering or snapshot-only checks. Set explicit budgets and fail required checks on regression. Separate fast PR checks from expensive browser/device/performance suite as justified; critical paths remain required. Preserve accessibility and test assertions during refactor. Report actual build/test/browser results and missing environments.

References: [Testing Library](https://testing-library.com/docs/react-testing-library/intro/), [Playwright](https://playwright.dev/docs/intro), [MSW](https://mswjs.io/docs/), [Web Vitals](https://web.dev/articles/vitals).
