# Contributing

Start with a request that an agent should recognize, the language-specific decision it must make and an observable way to verify its advice. A review of a failed write or a stale render makes a better worked example than a list of preferred tools.

## Change a skill

1. Keep the installable unit in `skills/<name>/`. Its `SKILL.md` has the same kebab-case name, a trigger-oriented description and a string `metadata.version`. Keep the license declaration and bundled license with the skill.
2. Keep decisions an agent needs on most requests in the entry point. Put worked cases, framework details and runnable examples behind relative links within that directory. Indicate the assumptions and test status of database snippets.
3. Update affected examples, tests and diagrams together. Edit Graphviz DOT sources and render the corresponding SVG with `dot -Tsvg input.dot -o output.svg`. Provide meaningful alt text where the figure is embedded.
4. Update the catalog and changelog when discovery or behavior changes. Version each changed skill independently. Give each new language example a check that runs through a normal entry point.

## Verify a pull request

Run `make check` from a Git checkout. The same three scripts run in GitHub Actions. Include the commands run, failures and any unavailable services in the pull request. For a substantive skill edit, try a realistic request using only the installable directory. Check that the answer chooses a compatible design and a test capable of exposing the defect.

Use `uv lock` when changing Python development dependencies. For npm example dependency changes, update the manifest and package-lock together in that example. Run the matching check from a clean dependency installation. Keep generated installs, build output and local tooling caches out of the catalog.
