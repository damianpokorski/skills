# Why prep-commit is shaped this way

## The release-preset trap, in detail

Verified against `conventional-changelog-angular@8.3.1`, which is
`@semantic-release/commit-analyzer`'s default: its `headerPattern` is
`/^(\w*)(?:\((.*)\))?: (.*)$/` and it has no `breakingHeaderPattern`. `!` is
not `\w`, so `feat!: thing` parses with no type at all and cuts no release; not
a major downgraded to a minor, nothing. `feat(api)!:` and `fix!:` behave the
same. Only the `BREAKING CHANGE:` footer yields a major, and it must be the
space-separated form: angular's `noteKeywords` is that string only, so the
hyphenated `BREAKING-CHANGE:`, which the Conventional Commits spec calls
synonymous and commitlint accepts, yields minor.

commitlint accepts `feat!:`, so both hooks go green and the failure is silent
until someone notices no version was published. That is why `.releaserc.json`
pins `"preset": "conventionalcommits"`, the parser commitlint already uses, and
why `sdlc commit-check` reports the release under both presets.

## Why the gate is re-run (or re-used) here

It is the one check in the close that is independent of whatever the build
believed. With `sdlc gate` the independence comes from the tree hash rather
than from running the same command twice: a pass recorded on the exact bytes
being committed is the same evidence as a fresh run, and a changed tree runs
again.

## Why the index is reconciled before grouping

An index can hold paths that no longer exist on disk: an example config from
before a rename, test files that moved. A commit at that moment undoes the
rename and the move in a commit whose message describes something else. The
check compares the index to the filesystem; note that `git ls-files` and
`git ls-files --cached` list the same thing, so diffing them against each other
always returns nothing.

## Why the quoting rules are a program

A drafted message routinely contains backticks, `$` and apostrophes. In a
double-quoted `-m` value, backticks run as command substitution and `$`
expands, so the commit silently contains something other than what was
reviewed. In single quotes an apostrophe ends the string. `$'...'` expands
backslash escapes only. Interactive zsh history-expands `!` even inside double
quotes. `body-max-line-length` is 100 and a `-m` paragraph is one unwrapped
line. Six rules, each a trap, is exactly the kind of thing to encode once.

## Why `git reset` in a split is called out

`git reset` without `--hard` never touches working-tree content, but it does
destroy the index as a distinct state, and that is not recoverable: a partial
`git add -p` selection leaves no trace in the working tree and has no reflog.
Step 3 forbids folding the owner's staged work into a grouping, and a bare
`reset` is how that happens by accident.
