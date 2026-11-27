# Architecture Skills

Five installable [Agent Skills](https://agentskills.io/specification) for designing, reviewing and refactoring software. Each follows one change from its public entry point to the code that owns its state. The backend skills use a profile update to explain atomic writes, errors and retries. The React skill follows a user switching tenants while a request is in flight.

## Choose a skill

| Skill | Use it when | Work through an example |
| --- | --- | --- |
| [Go](skills/golang-architecture/SKILL.md) | A handler, package or goroutine needs a clear interface, cancellation policy or atomic store operation. | [Two writers lose a version increment](skills/golang-architecture/references/workflow.md) |
| [Python](skills/python-architecture/SKILL.md) | A service mixes framework models, async tasks and transaction ownership. | [An atomic batch shares an AsyncSession](skills/python-architecture/references/workflow.md) |
| [Rust](skills/rust-architecture/SKILL.md) | Ownership, crate visibility, trait dispatch or a Tokio task lifetime affects the public contract. | [A timed-out worker keeps running](skills/rust-architecture/references/workflow.md) |
| [TypeScript backend](skills/typescript-backend-architecture/SKILL.md) | A Node API or worker needs runtime validation, an abort policy or safe retries. | [The acknowledgement is lost after a write](skills/typescript-backend-architecture/references/workflow.md) |
| [React + TypeScript](skills/react-typescript-architecture/SKILL.md) | A route, component or query cache has unclear ownership of user-visible state. | [Old rows appear after navigation](skills/react-typescript-architecture/references/workflow.md) |

For a full-stack Next.js feature, use the React skill for rendering, navigation and cache state. Use the backend skill for server-side authorization, writes and background jobs. Each skill ships its own references, diagrams, runnable example, tests and license.

## Install

Run these commands in the target project with Git and Node.js 22.20+ installed. The first lists the catalog. The second installs one project-local skill for Codex.

```sh
npx skills@1.9.0 add howardshaw/architecture-skills --list
npx skills@1.9.0 add howardshaw/architecture-skills --skill python-architecture -a codex -y
```

Install all five for Codex and Claude Code with:

```sh
npx skills@1.9.0 add howardshaw/architecture-skills --skill '*' -a codex -a claude-code -y
```

To install manually, copy a complete directory from `skills/` into the target project's `.agents/skills/` for Codex or `.claude/skills/` for Claude Code. The language toolchains below are needed only to run the examples and contributor checks. [Skills CLI documentation](https://github.com/vercel-labs/skills)

## Try it

```text
Use $golang-architecture to review the profile sync handler. Two requests can
update the same ID. Trace the write, show any interleaving that loses an update
and suggest a test that would fail. Keep this review read-only.
```

```text
Use $react-typescript-architecture to fix the customer list showing old rows
after an organization switch. Preserve search and retry. Test what the user
sees before the second request completes.
```

## Develop

Install uv, Python 3.11+, Go 1.22+, a C compiler for Go race checks, stable Rust with rustfmt and Clippy, Node.js 22.20+ with npm, Git, Bash and Make. The first run fetches locked dependencies. The scripts build npm examples in temporary directories.

```sh
make catalog    # validate skill metadata, local links, licenses and diagram pairs
make core       # validate the catalog and run the four backend examples and React model
make react      # run model and component tests, type-check and build the UI
make smoke      # discover and install the working tree for Codex and Claude Code
make check      # run core, react and smoke
```

See the [verification scope](VALIDATION.md), [contribution guide](CONTRIBUTING.md) and [changelog](CHANGELOG.md).

## License

The catalog and its skills are distributed under the [Apache License 2.0](LICENSE).
