# Python: architecture, packages and dependency rules

![Layer dependencies](../assets/diagrams/layers.svg)

Arrows indicate source dependencies, not dynamic invocation. Application code invokes injected implementations via a protocol. Adapters can depend on application ports; domain and application must not import concrete adapters. Bootstrap owns assembly, not business behavior.

| Layer | Owns | Must not own |
|---|---|---|
| Domain | Entities, dataclasses, value objects, invariants, domain errors | ORM, FastAPI, external I/O, HTTP errors |
| Application | Use cases, commands/queries, authorization, ports, transaction intent | SQLAlchemy sessions, request objects, vendor SDK models |
| Infrastructure | Repository, ORM mapping, DB/Redis/HTTP/LLM adapters | Transport response mapping, unrelated business policy |
| Presentation | FastAPI/CLI/consumer schemas, validation, authn integration, error mapping | Direct database access, use-case rules |
| Bootstrap | Settings, constructor wiring, lifespan, shutdown | Business decisions |

## Feature-first modules

![Feature modules](../assets/diagrams/modules.svg)

```text
pyproject.toml
uv.lock                         # if uv is used
src/platform_app/
  bootstrap/
    app.py                      # FastAPI factory
    container.py                # explicit dependency construction
    settings.py
    lifespan.py
  modules/
    agent/
      domain/                   # entities.py, errors.py, rules.py
      application/              # commands.py, use_cases.py, ports.py, errors.py
      infrastructure/           # repository.py, models.py, uow.py
      presentation/             # router.py, schemas.py
    session/
    run/
  shared/
    kernel/                     # stable, small domain-neutral values
    infrastructure/             # database, clients, telemetry
    presentation/               # error mapping
migrations/
tests/
  unit/                         # mirror features
  integration/
  contract/
  e2e/
  architecture/
  fixtures/
docs/architecture.md
docs/adr/
```

Include `__init__.py` files where the packaging strategy requires them; use a `src` layout when practical. Do not create empty folders just to satisfy a template. Keep tests out of the production import graph. Use well-named packages instead of dumping behavior into `utils.py` or `common.py`.

## Modeling and ports

- Prefer pure dataclasses, enums and explicit methods for domain rules. Frozen values are useful where immutability is appropriate, but nested mutable objects remain mutable. Validate meaningful invariants in domain rather than relying exclusively on request validation.
- Use `Protocol` for consumer-owned structural interfaces when the use case needs substitution. Prefer plain functions and concrete classes where abstractions add no value. A port specifies sync/async behavior, expected errors, side effects, timeouts and consistency.
- Keep ORM mapped objects and `AsyncSession` in infrastructure. Avoid returning lazy-loading relationships through application ports. Keep FastAPI `Depends`, request DTOs, HTTPException and framework-specific objects outside domain/application.
- Use Pydantic for HTTP DTOs and settings; use dataclasses or other stable typed values for application contracts. Do not duplicate every type purely for layering; map when compatibility, persistence or semantic boundaries differ.
- A read model can be projected efficiently through a query port rather than reconstructing aggregates. Introduce CQRS infrastructure only if requirements justify it.
- Cross-module interactions use public application APIs/typed contracts or versioned events. Do not import private repositories or write another module's tables. Keep shared/kernel neutral and small. Define cross-module consistency explicitly.

## Enforce imports in CI

Example Import Linter configuration for an installed package named `platform_app`. Adapt the actual package paths. The layers contract forbids outward imports and allows presentation/infrastructure to be independent sibling layers; bootstrap lives outside the feature. Use forbidden contracts as well for third-party imports and cross-feature internals.

```ini
[importlinter]
root_package = platform_app
include_external_packages = True

[importlinter:contract:agent-layers]
name = Agent feature layers
type = layers
layers =
    platform_app.modules.agent.presentation | platform_app.modules.agent.infrastructure
    platform_app.modules.agent.application
    platform_app.modules.agent.domain

[importlinter:contract:domain-no-frameworks]
name = Agent core must not import frameworks
type = forbidden
source_modules =
    platform_app.modules.agent.domain
    platform_app.modules.agent.application
forbidden_modules =
    fastapi
    sqlalchemy
    redis
    httpx
```

Configure external modules present in the project and add vendor SDKs, shared outer-layer packages and other features' private implementations as needed. Use the installed Import Linter version's supported syntax, run `lint-imports`, and prove a negative import fixture fails. Guard indirect dependencies as well. The feature may import a sanctioned public module contract, but that contract must not re-export infrastructure. Type-only imports are not an excuse to leak infrastructure types into core contracts.

If Import Linter cannot represent the required rule, implement a focused AST/import-graph test that accounts for relative imports, dynamic import exceptions and package roots. Document exemptions with owners. Python package naming and underscore conventions alone do not enforce boundaries.

References: [Python typing](https://docs.python.org/3/library/typing.html), [Import Linter](https://import-linter.readthedocs.io/), [Python packaging](https://packaging.python.org/), [SQLAlchemy](https://docs.sqlalchemy.org/).
