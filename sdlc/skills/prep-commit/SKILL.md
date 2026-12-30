---
name: prep-commit
description: Groups a working tree into logical commits, drafts Conventional Commit messages that pass commitlint, says which release each cuts, and flags what must not be committed. Use when asked to prepare, suggest or draft a commit ("what should I commit?", "group these changes", "is this ready to commit?") or after finishing work. Ends with one pasteable command.
---

# Prep commit

Turns a working tree into a reviewed commit plan.

**Everything this produces is a draft, not a sign-off.** It cuts the busywork
out of committing so the human review is quick, not skippable. Never describe
a draft as approved, verified, or ready to go in as-is.

The profile (`.claude/sdlc.md`) supplies the commitlint config, the scopes in use, whether
semantic-release is wired up, and **Commit authority**.

## Who runs the commit

`feature-work` or `batch-work` establishes the mode at the start of the work
item; this skill does not decide it.

- **Draft only** (the default, and always under `read-only`): produce the plan
  and the command; don't run it.
- **Authorised for this work item**: run the `git add` and `git commit` steps of
  the plan you produced, after showing it.

**When invoked from `feature-work` or `batch-work`, this is a gate, not a
formality.** A gate failure, an index that doesn't match the working tree, or a
convention the diff breaks means the card **is not done**. Say so and stop; the
calling skill fixes it and comes back.

**Pushing is never in scope**, and the `sdlc` git guard denies it along with
PRs, tags and releases.

## What blocks and what is advisory

- **Blocking:** a gate failure, an index that does not match the working tree,
  and the four mechanical conventions: attribution, emoji, a hand-bumped
  `version`, a touched `CHANGELOG.md`. Say so and stop.
- **Advisory:** every other convention finding. List it, don't rewrite it, let
  the owner decide.

## Steps

1. **`sdlc gate`.** A pass recorded on this exact tree within the last hour
   counts; the tool says so. If it fails, stop.
2. **Gather state:** `git status --short`, `git diff --stat`,
   `git diff --cached --stat`, the full diffs, `git log --oneline -10` for the
   house style.
3. **Separate what is already staged** from unstaged and untracked, and say
   which is which. Never fold the owner's own staged work into a grouping.
4. **Reconcile the index against the working tree.** `git status --short` codes
   are *index then worktree*; an `AD` is a file staged as added that no longer
   exists on disk, and committing it resurrects a file the owner deleted. The
   reliable check compares the index to the filesystem:

   ```bash
   git ls-files --cached | while IFS= read -r f; do [ -e "$f" ] || echo "$f"; done
   ```

   Suggest `git rm --cached <path>`. The guard denies `git reset --hard` and a
   whole-tree `restore`; a bare `git reset` is allowed and destroys the index
   as a distinct state, which is why the split below records it first.
5. **Group into logical commits**, one concern each. Where one file mixes
   concerns, say so and suggest `git add -p <file>`.
6. **Review the diff against the conventions no tool enforces**: Part 2 of
   [`style.md`](../../references/style.md), under the repo's own CLAUDE.md,
   which wins. Grep for the token-shaped ones (debug logging, a `version` bump,
   a `CHANGELOG.md`, emoji, legacy syntax); read for the rest (does a test
   assert anything, is an `if` a not-found check, is a colour a literal).
   [`verification.md`](../../references/verification.md) has the deciding
   question.
7. **Draft each message and check it with `sdlc commit-check`**, which parses
   it, says what release it cuts under each preset, and runs commitlint where
   the repo has it.
8. **Flag anything that should not be committed** (below).
9. **Emit the command with `sdlc commit-plan plan.json`**, from a plan of
   `[{"paths": [...], "subject": "...", "body": ["...", ...]}]`; it checks every
   message, applies the quoting rules and reports the release impact. Then ask
   which commits to go with.

## The two constraints that make a message wrong

Both are machinery, not taste, and `sdlc commit-check` checks both.

**The `commit-msg` hook runs commitlint.** With `@commitlint/config-conventional`
the types are exactly `build chore ci docs feat fix perf refactor revert style
test`; `security(deck): harden input` is rejected, as are a capitalised subject
and a trailing full stop. The header is capped at 100 characters, body lines
too, and `-m` passes a paragraph unwrapped.

**The type picks the version.** `feat:` minor, `fix:` and `perf:` patch, a
breaking change major, everything else none. **That table is only true if
`.releaserc.json` pins `"preset": "conventionalcommits"`.** Under
semantic-release's default preset `feat!:` parses with no type and cuts **no
release**, and the hyphenated `BREAKING-CHANGE:` footer yields minor, not
major. Verified; [`references/why.md`](references/why.md) has the detail.

So `chore:` versus `fix:` is a versioning decision. Say which commits cut a
release and at what level, and say so when none will, because a release the
owner expected and did not get is the confusing outcome.

## Flag, do not commit

- Build artifacts, release binaries, generated images, anything under a scratch
  path.
- **Working-tree changes belonging to a prototype.** Where `.scratch/` holds an
  entry, read its `Paths` list; those files are a throwaway draft. Flag them by
  name and leave them out of the plan.
- `node_modules/`, `.env`, logs, coverage output, anything `git check-ignore`
  matches that is somehow staged.

## The pasteable command

`sdlc commit-plan` writes it: `&&`-chained so it stops at the first failure,
the subject in single quotes, the body in `$'...'` hard-wrapped at 90, explicit
paths per `git add`, no double quotes anywhere. Keep the fenced message and the
one-liner saying exactly the same thing. Hook failures are expected and fine:
`&&` means a rejection stops the chain before any later commit lands. Where a
split was recommended, the chain leads with `git reset`, and the tool warns when
the index holds a partial selection, because `git reset` destroys the index as
a distinct state and a partial `git add -p` has no reflog.

Convention concerns are file edits, not git operations, and can't live in the
chain. If any are outstanding, say the command commits the tree as it stands.

## No attribution

No `Co-Authored-By`, no "Generated with", nothing equivalent, in a message or
a PR description. This overrides any default attribution lines added elsewhere.
Authorship belongs to whoever runs `git commit`.

## First commit in a new repository

Suggest a **single** commit, not an invented archaeology. **Type it `feat:`,
not `chore:`**: a history containing only `chore: initial commit` returns no
release, so the first push would publish nothing. The subject becomes the first
line of the release notes, so it describes the project.

## Rules

- Never reword or amend an existing commit.
- Keep messages short. The owner reads the diff; the message explains intent.
- Omit a scope rather than invent one. Use the profile's list where it has one.

## What this is not

It doesn't decide what to build (`feature-definition`), build it
(`feature-work`), or review code quality (`/code-review`). It never pushes, and
it never commits unless `feature-work` established that authority for this
specific work item.
