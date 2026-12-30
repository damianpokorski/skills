#!/usr/bin/env bash
# SessionStart hook. The plugin's bin/ is added to the Bash tool's PATH by
# Claude Code (verified live on 2.1.278, undocumented); this makes the same
# true where that behaviour is absent, by appending an export to the file the
# harness sources for the session's shell environment. Does nothing if the
# harness does not provide CLAUDE_ENV_FILE.
set -u
root="${CLAUDE_PLUGIN_ROOT:-}"
[ -n "$root" ] && [ -n "${CLAUDE_ENV_FILE:-}" ] || exit 0
printf 'export PATH="%s/bin:$PATH"\n' "$root" >> "$CLAUDE_ENV_FILE"
exit 0
