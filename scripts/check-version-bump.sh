#!/usr/bin/env bash
# Fails when files under a plugin changed since the base ref but that plugin's
# version did not. Usage: scripts/check-version-bump.sh <base-sha>
set -u
cd "$(dirname "$0")/.." || exit 1
base="${1:?base ref required}"
p=sdlc
changed=$(git diff --name-only "$base" HEAD -- "$p" | grep -c .)
if [ "$changed" -eq 0 ]; then echo "ok    $p: unchanged"; exit 0; fi
old=$(git show "$base:$p/.claude-plugin/plugin.json" 2>/dev/null | python3 -c "import json,sys;print(json.load(sys.stdin).get('version',''))" 2>/dev/null)
new=$(python3 -c "import json;print(json.load(open('$p/.claude-plugin/plugin.json')).get('version',''))")
if [ "$old" = "$new" ]; then
  echo "ERROR $p: $changed file(s) changed but version is still $new"
  exit 1
fi
echo "ok    $p: $old -> $new"
