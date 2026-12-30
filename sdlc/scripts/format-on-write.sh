#!/usr/bin/env bash
# PostToolUse hook for Write, Edit and MultiEdit.
#
# Formats the file that was just written with the project's Biome, so
# formatting churn never reaches the diff at commit time. Formatter only, never
# lint fixes: a lint fix is a reviewable semantic change, a format is not.
# Never blocks: every failure path exits 0.
#
# The profile switches it off: a `Format on write` line that says `none`, or
# names a repo-level hook (settings.json), means this one does nothing, so a
# repo that pins Biome its own way does not get two formatters per write. The
# binary is resolved the way the repo pins it: `mise exec` where mise.toml
# pins biome, then the project's node_modules, then bunx.

set -u

if command -v jq >/dev/null 2>&1; then
  f=$(jq -r '.tool_input.file_path // empty' 2>/dev/null) || exit 0
else
  f=$(sed -n 's/.*"file_path"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -1)
fi
[ -n "$f" ] && [ -f "$f" ] || exit 0

root="${CLAUDE_PROJECT_DIR:-.}"
[ -f "$root/biome.json" ] || [ -f "$root/biome.jsonc" ] || exit 0

profile="$root/.claude/sdlc.md"
if [ -f "$profile" ]; then
  fow=$(grep -iE '^\s*-\s*\*\*Format on write:?\*\*' "$profile" | head -1)
  case "$fow" in
    *none*|*settings.json*|*own\ hook*|*repo\ hook*) exit 0 ;;
  esac
fi

if [ -f "$root/mise.toml" ] && grep -qE '^\s*biome\s*=' "$root/mise.toml" && command -v mise >/dev/null 2>&1; then
  (cd "$root" && mise exec -- biome format --write --files-ignore-unknown=true "$f") || true
elif [ -x "$root/node_modules/.bin/biome" ]; then
  "$root/node_modules/.bin/biome" format --write --files-ignore-unknown=true "$f" || true
elif command -v bunx >/dev/null 2>&1; then
  (cd "$root" && bunx --bun biome format --write --files-ignore-unknown=true "$f") || true
fi

exit 0
