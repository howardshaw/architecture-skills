#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
cd "$ROOT/skills/react-typescript-architecture/assets/example"
cp -R src tests package.json package-lock.json tsconfig*.json index.html vite.config.ts "$TMP/"
cd "$TMP"
npm ci --no-audit --no-fund
npm test
npm run build
