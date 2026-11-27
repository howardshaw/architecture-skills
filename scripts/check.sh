#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
cd "$ROOT"

uv run --locked python scripts/validate_skills.py
(
  cd skills/golang-architecture/assets/example
  unformatted=$(gofmt -l .)
  if [[ -n "$unformatted" ]]; then
    printf 'Unformatted Go files:\n%s\n' "$unformatted" >&2
    exit 1
  fi
  go vet ./...
  go test ./...
  go test -race ./...
)
(
  cd skills/python-architecture/assets/example
  PYTHONDONTWRITEBYTECODE=1 uv run --project "$ROOT" --locked python -m unittest discover -s tests -v
)
# Keep build output and npm dependencies outside the installable skills.
backend=skills/typescript-backend-architecture/assets/example
mkdir "$TMP/backend"
cp -R "$backend/src" "$backend/tests" "$backend"/{package.json,package-lock.json,tsconfig.json} "$TMP/backend/"
(
  cd "$TMP/backend"
  npm ci --no-audit --no-fund
  npm test
)
react=skills/react-typescript-architecture/assets/example
mkdir "$TMP/react-core"
cp -R "$react/src" "$react/tests" "$react"/{package.json,tsconfig.core.json} "$TMP/react-core/"
(
  cd "$TMP/react-core"
  "$TMP/backend/node_modules/.bin/tsc" -p tsconfig.core.json
  node dist-core/tests/core.test.js
)
(
  cd skills/rust-architecture/assets/example
  export CARGO_TARGET_DIR="$TMP/rust-target"
  cargo fmt --all -- --check
  cargo check --all-targets --locked
  cargo clippy --all-targets --locked -- -D warnings
  cargo test --locked
)
