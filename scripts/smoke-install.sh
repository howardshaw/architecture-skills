#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
cd "$ROOT"

# Assemble the working-tree version users would receive from Git, including
# uncommitted edits and excluding local caches and build products.
git ls-files --cached --others --exclude-standard -z -- skills > "$TMP/files"
while IFS= read -r -d '' path; do
  [[ -f "$path" ]] || continue
  mkdir -p "$TMP/catalog/$(dirname "$path")"
  cp "$path" "$TMP/catalog/$path"
done < "$TMP/files"

mkdir "$TMP/project"
cd "$TMP/project"
export DISABLE_TELEMETRY=1 DO_NOT_TRACK=1 CI=1
cli=(npx --yes skills@1.9.0)
"${cli[@]}" add "$TMP/catalog" --list > "$TMP/listing"
cat "$TMP/listing"
for entry in "$TMP/catalog"/skills/*/SKILL.md; do
  name=$(basename "$(dirname "$entry")")
  grep -Fq "$name" "$TMP/listing"
done
"${cli[@]}" add "$TMP/catalog" --skill '*' -a codex -a claude-code -y --copy
for dest in .agents/skills .claude/skills; do
  diff -r "$TMP/catalog/skills" "$dest"
done
echo 'Verified discovery and complete skill contents for Codex and Claude Code.'
