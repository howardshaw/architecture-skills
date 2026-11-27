---
name: react-typescript-architecture
description: Design, review or refactor React features, hooks and Next.js client/server boundaries when ownership of route state, cached data, mutations or accessible interaction is unclear.
license: Apache-2.0
metadata:
  version: "1.1.0"
---

# React and TypeScript UI architecture

Start with one user journey. Trace route parameters, the data request, the render and any write back to the server. For each value, identify its owner and what should happen on navigation, tenant switch, request failure and retry.

## Make the boundary explicit

- Keep drafts and transient interactions at the component that owns them. Put shareable navigation in the URL. Derive filtered or sorted views from current inputs during render. Use the existing loader or query cache for server data.
- Include every input that changes the result in the query identity, including tenant or viewer scope where applicable. Prevent old data from appearing under a new identity while a request is pending. Clear sensitive cached data on logout as required by the application.
- Validate incoming JSON before it becomes view state. Keep secrets, database clients and authorization checks on the server. A Next.js client boundary pulls its transitive imports into the client graph. Pass the smallest authorized DTO across it.
- Handle the interaction's actual states. A failed first load needs a recoverable error. A failed background refresh may retain usable data. Preserve form edits on a rejected mutation and reconcile speculative changes against the server.
- Use native controls, accessible names and visible focus. Test the transition through the interface, including what users can see or activate while a promise is pending. Use an error boundary for render failures and explicit handling for event or async failures.

For a **design**, map source of truth and component/server ownership for the journey. For a **review**, reproduce a stale render, broken keyboard path or failed recovery. For a **refactor**, preserve the current interaction and move one owner at a time.

## References

- [Feature composition, routes and server/client imports](references/architecture.md)
- [UI errors, boundaries and recovery](references/errors.md)
- [Cache identity, async races and mutations](references/concurrency-persistence.md)
- [Interaction, accessibility and performance testing](references/testing-quality.md)
- [Runnable profile console and component tests](references/examples.md)
- [Worked review of a tenant switch](references/workflow.md)
- [Streaming agent interfaces and session state](references/agent-ui.md)
