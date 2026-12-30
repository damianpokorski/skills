#!/usr/bin/env bash
# PreToolUse hook for the Bash tool.
#
# Denies the git and gh operations the SDLC practice never permits, whatever
# the commit authority: anything that leaves the machine, rewrites history,
# creates a repo issue, or stages blindly. The reason is returned to the model
# so it can hand the step to the engineer instead of trying a variant.
#
# It guards against a cooperative agent's mistakes, not against evasion: a
# command deliberately hidden in another language's process spawn is out of
# scope. Common shell wrappers (sh -c, eval, xargs, timeout, nohup, env) are
# peeled and the inner command re-scanned.
#
# Input: the hook JSON on stdin. Output: nothing (allow) or a permissionDecision
# JSON (deny). Exit 0 either way; a guard that crashes must not block work.

set -u

input=$(cat 2>/dev/null) || exit 0
if command -v jq >/dev/null 2>&1; then
  cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty' 2>/dev/null) || cmd=""
else
  # Without jq: the command string ends at the first unescaped quote.
  cmd=$(printf '%s' "$input" | tr '\n' ' ' | sed -n 's/.*"command"[[:space:]]*:[[:space:]]*"\(\([^"\\]\|\\.\)*\)".*/\1/p' | head -1 | sed 's/\\n/ /g; s/\\t/ /g; s/\\"/"/g')
fi
[ -n "$cmd" ] || exit 0

deny() {
  if command -v jq >/dev/null 2>&1; then
    jq -n --arg r "$1" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'
  else
    printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"%s"}}\n' "$1"
  fi
  exit 0
}

# Peel wrappers until the first word is the real command. Quoted strings
# handed to a shell (-c) are unwrapped so the inner command is scanned too.
peel() {
  local s="$1" prev=""
  while [ "$s" != "$prev" ]; do
    prev="$s"
    s=$(printf '%s' "$s" | sed -E 's/^[[:space:]]+//; s/^([A-Za-z_][A-Za-z0-9_]*=[^[:space:]]*[[:space:]]+)*//')
    # shell keywords that can precede a command in one segment, a leading backslash, a quoted command word
    s=$(printf '%s' "$s" | sed -E 's/^(then|do|else|elif|if|while|until)[[:space:]]+//; s/^[({][[:space:]]*//; s/^\\//; s/^"(git|gh)"[[:space:]]/\1 /; s/^'"'"'(git|gh)'"'"'[[:space:]]/\1 /')
    s=$(printf '%s' "$s" | sed -E 's/^(command|builtin|exec|sudo|doas|nohup|nice|ionice|time|caffeinate)[[:space:]]+//')
    s=$(printf '%s' "$s" | sed -E 's/^env([[:space:]]+-[^[:space:]]+)*([[:space:]]+[A-Za-z_][A-Za-z0-9_]*=[^[:space:]]*)*[[:space:]]+//')
    s=$(printf '%s' "$s" | sed -E 's/^timeout([[:space:]]+-[^[:space:]]+)*[[:space:]]+[0-9]+[smhd]?[[:space:]]+//')
    s=$(printf '%s' "$s" | sed -E 's/^xargs([[:space:]]+-[^[:space:]]+)*[[:space:]]+//')
    s=$(printf '%s' "$s" | sed -E 's/^eval[[:space:]]+//')
    # a whole-string quoted command (eval "git push") loses its quotes; a stray
    # closing paren or brace from a split subshell goes too
    s=$(printf '%s' "$s" | sed -E "s/^'(.*)'[[:space:]]*$/\1/; s/^\"(.*)\"[[:space:]]*$/\1/; s/[)}][[:space:]]*$//; s/^['\"]+//")
    # an unpaired trailing quote is the tail of a split `sh -c '... && git push'`
    case "$(printf '%s' "$s" | tr -cd "'" | wc -c | tr -d ' ')" in 1|3|5|7|9) s=$(printf '%s' "$s" | sed -E "s/'[[:space:]]*$//");; esac
    case "$(printf '%s' "$s" | tr -cd '"' | wc -c | tr -d ' ')" in 1|3|5|7|9) s=$(printf '%s' "$s" | sed -E 's/"[[:space:]]*$//');; esac
    # sh -c '...' / bash -lc "..." : take the inner string
    if printf '%s' "$s" | grep -qE '^(ba|z|da|k)?sh([[:space:]]+-[A-Za-z]*)*[[:space:]]+-[A-Za-z]*c[A-Za-z]*[[:space:]]+'; then
      s=$(printf '%s' "$s" | sed -E 's/^(ba|z|da|k)?sh([[:space:]]+-[A-Za-z]*)*[[:space:]]+-[A-Za-z]*c[A-Za-z]*[[:space:]]+//')
      s=$(printf '%s' "$s" | sed -E "s/^'(.*)'[[:space:]]*$/\1/; s/^\"(.*)\"[[:space:]]*$/\1/; s/^\\\$'(.*)'[[:space:]]*$/\1/")
    fi
  done
  printf '%s' "$s" | tr -s ' '
}

check_segment() {
  local s="$1" g
  case "$s" in
    git\ *|git)
      # Quoted spans are message text, not flags: `-m 'add --amend guard'` must not match --amend.
      s=$(printf '%s' "$s" | sed -E "s/'[^']*'/''/g; s/\"[^\"]*\"/\"\"/g")
      # Drop global options such as `-C <dir>`, `-c k=v`, `--git-dir=x`, `--no-pager` before the verb.
      g=$(printf '%s' "$s" | sed -E 's/^git([[:space:]]+(--[A-Za-z-]+=[^[:space:]]*|-[A-Za-z-]+([[:space:]]+[^-[:space:]][^[:space:]]*)?))*[[:space:]]+/git /')

      printf '%s' "$g" | grep -qE '^git push( |$)' && deny "git push is never permitted under any commit authority. The chain stops at the local commit; the engineer pushes. (sdlc git guard)"
      printf '%s' "$g" | grep -qE '^git tag +(-[asfdum]|--(annotate|sign|force|delete|message)|[A-Za-z0-9_./])' && deny "Creating or deleting a tag is a release action and is never permitted. Listing tags is fine. (sdlc git guard)"
      printf '%s' "$g" | grep -qE '^git (rebase|filter-branch|filter-repo)( |$)' && deny "History is never rewritten by the agent. Read git history, never rewrite it. (sdlc git guard)"
      printf '%s' "$g" | grep -qE '^git commit( +[^ ]+)* +--amend( |$)' && deny "Amending a commit rewrites history and is never permitted. Make a new commit instead. (sdlc git guard)"
      printf '%s' "$g" | grep -qE '^git reset( +[^ ]+)* +--hard( |$)' && deny "git reset --hard discards work that may not be recoverable. Say what you want reverted and let the engineer run it. (sdlc git guard)"
      printf '%s' "$g" | grep -qE '^git reflog +expire( |$)' && deny "Expiring the reflog destroys the only recovery path and is never permitted. (sdlc git guard)"
      printf '%s' "$g" | grep -qE '^git branch( +[^ ]+)* +(-D|-d|--delete)( |$)' && deny "Deleting a branch is never permitted. (sdlc git guard)"
      if printf '%s' "$g" | grep -qE '^git clean( +[^ ]+)* +(-[a-zA-Z]*[fdx]|--force)' && ! printf '%s' "$g" | grep -qE ' (-[a-zA-Z]*n[a-zA-Z]*|--dry-run)( |$)'; then
        deny "git clean deletes untracked files, including a prototype's .scratch/ notes. Dry-run is fine; list the paths and let the engineer delete. (sdlc git guard)"
      fi
      if printf '%s' "$g" | grep -qE '^git add( +[^ ]+)* +(-[a-zA-Z]*[Aau][a-zA-Z]*|--all|--update|--no-ignore-removal)( |$)' \
        || printf '%s' "$g" | grep -qE '^git add( +-[^ ]+)* +(\.|\./|:/|\*)( |$)'; then
        deny "Blanket staging (git add -A, -u, git add ., git add :/) sweeps unrelated and prototype work into a commit. Name explicit paths. (sdlc git guard)"
      fi
      printf '%s' "$g" | grep -qE '^git commit( +[^ ]+)* +(-[a-zA-Z]*a[a-zA-Z]*|--all)( |$)' && deny "git commit -a stages everything, which defeats the per-commit path list. Stage explicit paths, then commit. (sdlc git guard)"
      if printf '%s' "$g" | grep -qE '^git (checkout|restore)( +[^ ]+)* +(-- +)?(\.|\./|:/)( |$)' && ! printf '%s' "$g" | grep -qE '^git restore +--staged( +[^-][^ ]*)*$|^git restore +--staged +(\.|:/)$'; then
        deny "Restoring the whole working tree discards uncommitted work. Say which paths should be reverted and let the engineer run it. (sdlc git guard)"
      fi
      printf '%s' "$g" | grep -qE '^git stash +(drop|clear)( |$)' && deny "Dropping a stash is not recoverable. (sdlc git guard)"
      printf '%s' "$g" | grep -qE '^git (switch +-C|branch( +[^ ]+)* +(-f|--force)|update-ref|symbolic-ref)( |$)' && deny "Moving or overwriting a ref rewrites history and is never permitted. (sdlc git guard)"
      ;;
    gh\ *|gh)
      printf '%s' "$s" | grep -qE '^gh pr +(create|merge|close|reopen|edit|ready|review|comment|lock|unlock)( |$)' && deny "Opening, editing, reviewing or merging a PR is the engineer's step, never the agent's. Draft the description in the reply instead. (sdlc git guard)"
      if printf '%s' "$s" | grep -qE '^gh release( |$)' && ! printf '%s' "$s" | grep -qE '^gh release +(list|view|download)( |$)'; then
        deny "Releases are never cut by the agent. (sdlc git guard)"
      fi
      printf '%s' "$s" | grep -qE '^gh issue +(create|close|reopen|edit|delete|comment|lock|pin|transfer|develop)( |$)' && deny "Repo issues are never created or changed: the backlog is a private board of draft cards, and anything on a public repo's tracker is world-readable. Use the board. (sdlc git guard)"
      printf '%s' "$s" | grep -qE '^gh repo +(delete|edit|rename|archive|unarchive|fork|create)( |$)' && deny "Changing repository settings is never the agent's. (sdlc git guard)"
      printf '%s' "$s" | grep -qE '^gh (repo sync|workflow run|secret set|variable set|run (cancel|rerun|delete)|gist create|label (create|delete))( |$)' && deny "That gh command pushes, fires a workflow or changes repo state; it is the engineer's. (sdlc git guard)"
      if printf '%s' "$s" | grep -qE '^gh api +graphql( |$)' && printf '%s' "$s" | grep -qiE 'mutation' && ! printf '%s' "$s" | grep -qE 'ProjectV2|DraftIssue'; then
        deny "A GraphQL mutation outside the board (ProjectV2, DraftIssue) touches repo state. (sdlc git guard)"
      fi
      printf '%s' "$s" | grep -qE '^gh project +(delete|item-delete|field-delete|close)( |$)' && deny "Deleting a board, a card or a field is not reversible and is the owner's call; sdlc board delete --yes after the owner agreed. (sdlc git guard)"
      if printf '%s' "$s" | grep -qE '^gh api( |$)' && ! printf '%s' "$s" | grep -qE '^gh api +graphql( |$)'; then
        printf '%s' "$s" | grep -qE ' (-X|--method)[ =]*"?(POST|PATCH|PUT|DELETE)\b| (-f|-F|--field|--raw-field|--input)( |=)' && deny "A mutating gh api call against the REST API touches repo state. Board writes go through sdlc board or the GraphQL recipes. (sdlc git guard)"
      fi
      ;;
  esac
}

# Split on && ; || | and newlines, then peel wrappers and scan each segment;
# a peeled segment may itself contain separators, so split it again once.
# Normalise: backslash-newline continuations joined, tabs to spaces, then split
# on separators with awk (BSD sed does not accept \n in a replacement).
split_segments() {
  printf '%s' "$1" | sed -e ':a' -e '/\\$/N; s/\\\n//; ta' | tr '\t\n' '  ' | awk '{ gsub(/\$\(|`|\|\||&&|;|\|/, "\n"); print }'
}
while IFS= read -r seg; do
  [ -n "$seg" ] || continue
  inner=$(peel "$seg")
  # an absolute path to git is still git
  inner=$(printf '%s' "$inner" | sed -E 's#^/[^ ]*/(git|gh)( |$)#\1 #')
  if printf '%s' "$inner" | grep -qE '\|\||&&|;|\|'; then
    while IFS= read -r sub; do check_segment "$(peel "$sub")"; done <<<"$(split_segments "$inner")"
  else
    check_segment "$inner"
  fi
done <<<"$(split_segments "$cmd")"

exit 0
