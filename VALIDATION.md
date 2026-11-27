# Verification scope

Run `make check` for the full suite or use a single command below. CI uses these same entry points. Results for each pushed revision are available in [GitHub Actions](https://github.com/howardshaw/architecture-skills/actions/workflows/ci.yml).

| Command | Evidence |
| --- | --- |
| `make catalog` | Frontmatter and version, directory names, local Markdown links, bundled license, well-formed SVG and corresponding DOT files. |
| `bash scripts/check.sh` | Catalog checks, Go formatting/vet/unit/race checks, Python async unit tests, TypeScript service and React model tests, Rust formatting/check/Clippy/tests. Backend examples use in-memory stores. |
| `bash scripts/check-react.sh` | Clean npm installation, model tests, rendered UI interactions in jsdom, strict TypeScript checking and a Vite production build. |
| `bash scripts/smoke-install.sh` | Skills CLI discovery from a clean copy of the Git working tree, project-local copy installation for Codex and Claude Code, and recursive content comparison with the source. |

The PostgreSQL and SQLAlchemy snippets are illustrative. Proving commit, rollback, constraint or isolation behavior requires an integration test against the target database. The React component tests exercise the DOM in jsdom. Browser rendering, assistive-technology behavior, external queues and live-model evaluations require separate environments.
