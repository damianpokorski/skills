#!/usr/bin/env bash
# Fails when files under a plugin changed since the base ref but that plugin's
# version did not. Usage: scripts/check-version-bump.sh <base-sha>
set -u
cd "$(dirname "$0")/.."
base="${1:?base ref required}"
fail=0
for p in sdlc; do
  changed=$(git diff --name-only "$base" HEAD -- "$p" | grep -v '^$' | wc -l)
  [ "$changed" -gt 0 ] || continue
  old=$(git show "$base:$p/.claude-plugin/plugin.json" 2>/dev/null | python3 -c "import json,sys;print(json.load(sys.stdin).get('version',''))" 2>/dev/null)
  new=$(python3 -c "import json;print(json.load(open('$p/.claude-plugin/plugin.json')).get('version',''))")
  if [ "$old" = "$new" ]; then
    echo "ERROR $p: $changed file(s) changed but version is still $new"
    fail=1
  else
    echo "ok    $p: $old -> $new"
  fi
done
exit $fail
