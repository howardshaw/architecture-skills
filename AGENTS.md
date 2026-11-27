# Repository instructions

This repository distributes reusable architecture instructions, not an application runtime.

- Keep each skill self-contained in `skills/<kebab-case-name>/` with matching frontmatter name and a trigger-oriented description.
- Keep SKILL.md concise; detailed guidance and examples belong in references and assets. Relative links must stay within the skill.
- Preserve mandatory contracts versus recommendations; avoid unnecessary abstractions or claims of unverified results.
- Keep common principles aligned while preserving language-specific error, typing and concurrency semantics.
- Update diagrams (SVG and DOT), examples, tests and docs together. Label untested database snippets appropriately.
- Run `bash scripts/check.sh`, `bash scripts/check-react.sh`, and, when available, `bash scripts/smoke-install.sh`; report failures and unavailable checks explicitly.
- Do not add a root SKILL.md or duplicate skill directories; do not commit credentials or generated installations.
- Update changed skill metadata versions and the changelog for releases. Do not publish, change visibility or select licensing without owner authorization.
