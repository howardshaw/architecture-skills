# TypeScript backend architecture: feature-first, typed ports

![Dependency direction](../assets/diagrams/layers.svg)

Target Node.js services and workers, not browser UI. Prefer a modular monolith until independent deployment, scaling or ownership justifies service split. Choose Fastify for lean explicit API/plugin design; NestJS for larger teams that benefit from modules and DI; keep domain/application free of framework decorators in either case. Express is acceptable in existing projects. Do not replace frameworks just to satisfy a directory diagram.

```text
src/
  bootstrap/{config.ts,container.ts,main.ts}
  modules/
    agent/
      domain/{profile.ts,errors.ts}
      application/{sync-agent.ts,ports.ts,errors.ts}
      infrastructure/{postgres-repository.ts,mapper.ts}
      transport/{routes.ts,schemas.ts}
      index.ts                   # explicit public feature API
    session/ ...
    run/ ...
  shared/{kernel,observability,http,db}
tests/{unit,integration,contract,e2e,architecture}
```

![Feature modules](../assets/diagrams/modules.svg)

| Layer | Responsibility |
| --- | --- |
| Domain | readonly types, newtype/branded IDs after validation, discriminated unions, pure policies and state transitions |
| Application | commands/queries, use cases, authorization, port interfaces, transaction intent |
| Infrastructure | Prisma/Drizzle/Kysely/pg queries, Redis, queues, SDK adapters, mappings and UoW |
| Transport | HTTP/gRPC/CLI/worker handlers, runtime schemas, status mapping |
| Bootstrap | explicit constructors, validated config, resource lifecycle |

## Dependency rules
Transport -> application -> domain; infrastructure -> application ports/domain; bootstrap -> all. Inner layers do not import DB, HTTP framework, queue clients or provider SDKs (including type-only imports of private models). Use structural interfaces with narrow methods and explicit behavioral contracts; no one-interface-per-class or generic CRUD. Pure functions or direct concrete helper inside a layer are fine. Prefer constructor/factory injection. NestJS `@Injectable()` and provider tokens belong at assembly/adapter boundary; wire core services using factories. TypeScript interfaces erase at runtime, so DI tokens must be real values. Avoid service locators/global state.

Cross-feature imports go through an intentional public API or event contract. Avoid deep imports and cyclic barrel exports. Keep shared kernel small; avoid all-purpose `utils`. Use package `exports` and project references in larger workspaces; enforce via ESLint `no-restricted-imports`, dependency-cruiser or equivalent (resolve aliases, reexports and type imports). Workspaces (pnpm/npm) help when independently owned packages need boundaries; don't split every folder into a package.

## Type and runtime boundary
Enable `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `useUnknownInCatchVariables`, `noImplicitOverride` where feasible. Choose one consistent ESM/CJS and module resolution scheme (`NodeNext` for Node-native ESM; `Bundler` for a bundler); don't mix extension conventions. Treat HTTP, env vars, JSON, queue messages and provider responses as `unknown` until validated by Zod, JSON Schema/Ajv, TypeBox or equivalent. Prefer a single schema source with inferred TypeScript types; OpenAPI/generated clients must align. Never rely on `as` or generic `fetch<T>` for runtime validation. Domain invariants remain enforced even when input passed a transport schema.

Separate DTOs, persistence rows and business models where they differ. Don't expose Prisma model/transaction types to application. Use explicit serialization for Date/BigInt/decimal, nullable vs omitted fields and versioned events. Tenant identity comes from authenticated context, not arbitrary payload IDs. For complex query read paths, query directly into application-owned read models rather than mandatory aggregate hydration.

## Database and framework decisions
- PostgreSQL: choose Prisma for developer workflow, Drizzle/Kysely or `pg` for SQL control; use explicit SQL for atomic operations if ORM cannot represent them safely. Manage reviewed migrations, constraints and indexes. Do not use automatic schema push in production as migration governance.
- Fastify: validate requests using supported schemas, serialize safe responses, keep route hooks/middleware thin. Never accept untrusted executable schemas. NestJS: configure global validation and filters, but business rules remain in application/domain.
- Config: validate once on startup; keep secrets in secret manager/env and out of logging. Reuse pools/clients; close on shutdown. Use structured logging + OTel at ownership boundaries. AsyncLocalStorage may carry correlation metadata; do not make it the hidden source of authorization or transaction state.

References: [TypeScript TSConfig](https://www.typescriptlang.org/tsconfig/), [Fastify docs](https://fastify.dev/docs/latest/), [NestJS docs](https://docs.nestjs.com/), [Node.js](https://nodejs.org/docs/latest/api/).
