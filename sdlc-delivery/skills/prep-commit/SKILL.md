---
name: prep-commit
description: Groups a working tree into logical commits, drafts Conventional Commit messages, checks them against the repo's own commitlint rules, says which will cut a release, and flags anything that should not be committed. Use when asked to prepare, suggest or draft a commit — "what should I commit?", "group these changes", "is this ready to commit?" — or offer it after finishing a piece of work. Ends with one pasteable command. Runs the commit itself only where feature-work or batch-work established that authority for the current work item, and reports findings as a blocker rather than committing around them; never pushes.
---

# Prep commit

Turns a working tree into a reviewed commit plan.

**Everything this produces is a draft, not a sign-off.** It exists to cut the
busywork out of committing: gathering the diff, catching convention slips,
proposing wording, assembling the commands. That makes the human review quick.
It does not make the review skippable. Never describe a draft as approved,
verified, or ready to go in as-is.

Read `.claude/sdlc.md` for the gate command, the commitlint config, the scopes
in use, whether semantic-release is wired up, and **Commit authority**.

## Who runs the commit

Two modes. `feature-work` or `batch-work` establishes which one at the start of
the work item; this skill does not decide it:

- **Draft only** (the default, and always the case where the profile says
  `read-only`): produce the plan and the pasteable command. Don't run it. Many
  repos deny `git add` and `git commit` at the permission level, so the attempt
  would fail anyway.
- **Authorised for this work item**: you may run the `git add` and
  `git commit` steps of the plan you just produced, after showing it. Show the
  plan first regardless — a commit the owner didn't see the message for defeats
  the point.

**When invoked from `feature-work` or `batch-work`, this is a gate, not a
formality.** Anything surfaced here — a gate failure, an index that doesn't
match the working tree, a convention the diff breaks — means the card **is not
done**. Say so plainly and stop; the calling skill fixes it and comes back.
Don't commit around a known finding and leave the fix as follow-up.

**Pushing is never in scope, in either mode.** No `git push`, no
`gh pr create`, no tags, no releases. The chain stops at the last local commit.

## Division of labour

The hooks already cover part of the mechanical half: a `pre-commit` hook running
the formatter over staged files, and a `commit-msg` hook running commitlint.
**Don't re-run or re-implement either of those** — point at the actual command if
the owner wants one double-checked.

**The gate is different: re-running it is the point of this skill.** It is the
one check in the close that is independent of whatever the build already
believed, which is why Step 1 runs it and why `card-contract` says a finding here
can invalidate done items that already looked settled.

What this skill adds on top is the part no tool can do: reading the diff the way
a reviewer would, then drafting a message that fits it.

### What blocks and what is advisory

One rule, because "advisory" and "the card is not done" are different
instructions and both appear below:

- **Blocking:** a gate failure, an index that does not match the working tree,
  and the four mechanical conventions (attribution, emoji, a hand-bumped
  `version`, a new or edited `CHANGELOG.md`). Say so and stop.
- **Advisory:** every other convention finding. List it, don't silently rewrite
  it, and let the owner decide.

## The two constraints that make a message wrong

Both are enforced by machinery, not taste, so check a draft against them before
offering it.

**1. The `commit-msg` hook runs commitlint.** A message that doesn't parse is
rejected at commit time, leaving the owner holding a broken commit. With stock
`@commitlint/config-conventional` the allowed types are exactly:

```
build  chore  ci  docs  feat  fix  perf  refactor  revert  style  test
```

`security(deck): harden input` is **rejected** — a plausible type that doesn't
exist. So is `fix: Correct the thing.`, for the capitalised subject and the
trailing full stop. Subjects must not be sentence, start, pascal or upper case,
must not end in `.`, and the header is capped at 100 characters.

Check a draft without committing anything — commitlint reads stdin:

```bash
echo 'feat(audio): add per-app mute' | bunx commitlint
```

Worth actually running rather than eyeballing, since the failure mode is a
rejected commit.

**2. The type picks the version.** Where semantic-release is wired up it reads
these commits on every push to the release branch:

| Type | Release |
| --- | --- |
| `feat:` | minor |
| `fix:` / `perf:` | patch |
| `feat!:` or a `BREAKING CHANGE:` footer | major |
| everything else | none |

**That table is only true if the preset is pinned.** Verified against
`conventional-changelog-angular@8.3.1`, which is
`@semantic-release/commit-analyzer`'s **default**: its `headerPattern` is
`/^(\w*)(?:\((.*)\))?: (.*)$/` and it carries no `breakingHeaderPattern`. `!`
is not `\w`, so `feat!: thing` parses with **no type at all** and cuts **no
release** — not a major downgraded to a minor, nothing. `feat(api)!:` and
`fix!:` behave the same. Only the `BREAKING CHANGE:` footer form yields a major.

commitlint **accepts** `feat!:`, so both hooks go green and the failure is
silent until someone notices no version was published.

So `.releaserc.json` carries `"preset": "conventionalcommits"`, which is the
parser commitlint already uses — the two must agree. Where a project is on the
angular default instead, draft the footer form and never `!`.

So `chore:` versus `fix:` is a versioning decision, not a style one. **Say which
of the proposed commits will cut a release and at what level** — and if none
will, say that too, because a release the owner expected and did not get is the
confusing outcome. If the diff's real impact doesn't match the type that would
naturally fit, flag the mismatch rather than silently picking one.

## Steps

1. **Check the gate first.** The profile's check command must pass; proposing
   commits for a tree that doesn't build wastes the review. If it fails, say so
   and stop there.
2. **Gather state:** `git status --short`, `git diff --stat`,
   `git diff --cached --stat`, then the full diffs for content, and
   `git log --oneline -10` for the existing style.
3. **Separate what is already staged** from unstaged and untracked, and say
   which is which. Never fold the owner's own staged work silently into a
   grouping.
4. **Reconcile the index against the working tree** — see below.
5. **Group into logical commits**, one concern each. When a single file
   genuinely mixes concerns, say so and suggest `git add -p <file>` rather than
   pretending it splits cleanly.
6. **Review the diff against conventions no tool enforces** — see below.
7. For each commit, output the `git add` line, the message, and an optional body
   of bullets saying *what* and *why*.
8. **Flag anything that should not be committed.**
9. End with one pasteable command, then ask which commits to go with.

## Reconcile the index before grouping

`git status --short` codes are *index then worktree*. An `AD` is a file staged
as an addition that no longer exists on disk — committing it resurrects a file
the owner deleted.

This is not hypothetical. One repo's index still held an example config from
before the project was renamed, plus eleven test paths that had since moved. A
commit at that moment would have undone a rename and a file move in its very
first commit.

```bash
# staged as added or modified, but deleted on disk
git status --short | grep -E '^.D'

# every indexed path that no longer exists, including ones status abbreviates
git ls-files --cached | while IFS= read -r f; do [ -e "$f" ] || echo "$f"; done
```

The second form is the reliable one. Note that `git ls-files` and
`git ls-files --cached` list the *same* thing — the index — so diffing them
against each other always returns nothing. Compare the index against the
filesystem instead.

Report these explicitly. `git rm --cached <path>` is the form to suggest; the
blanket `git restore` and `git reset` forms are usually on the deny list.

## Review against conventions no tool enforces

Read the staged diff, and the surrounding file where a hunk alone doesn't show
enough.

The full list is Part 2 of `sdlc-core`'s `references/style.md` — the
judgment-call conventions, as opposed to the mechanical ones Biome already
owns. Read it where that plugin is installed. Where it isn't, the repo's own
CLAUDE.md is the authority and wins regardless; these are the ones that recur
most and are worth checking from memory:

- Test bodies have the project's required structure — where `// Arrange` /
  `// Act` / `// Assert` sections are a repo rule, they are a rule, including
  for trivial sections.
- Backend changes preserve the layering: no store access from a controller, no
  business-logic `if` in a repository, existence checks in the service.
- Route validation uses the project's chosen library, and the data-at-rest
  library stays on data at rest.
- No manual bump of a `package.json` `version` field, and no new or edited
  `CHANGELOG.md`, where versioning is semantic-release-only.
- Frontend components use the current syntax, not the legacy one.
- Anything visual reads design tokens rather than literals, and doesn't round a
  deliberately-odd spacing scale to the nearest 4 or 8.
- No emoji, where the project bans them — code, comments, or the message.
- No debug logging left behind — and check the diff, not the whole tree.

This step is advisory. Flag what looks off; don't silently rewrite it.

**Some of those are token-shaped and the rest are not**, so they want different
methods:

- **Grep is right** for debug logging, a `version` bump, a `CHANGELOG.md`, an
  emoji, a legacy syntax form. Each is an enumerable string.
- **Reading is the only thing that works** for the others: whether a test
  asserts anything meaningful, whether an `if` is a not-found check, whether a
  colour is a literal or a token, whether a comment is still true. A term list
  cannot contain the thing you failed to think of.

See `sdlc-core`'s `references/verification.md` for the deciding question.

## Flag, do not commit

- Build artifacts and release binaries
- Generated images and anything under a scratch path
- `node_modules/`, `.env`, logs, coverage output
- Anything matching `git check-ignore` that is somehow staged anyway

## The pasteable command

Chain with `&&` so it stops at the first failure, in its own fenced block. Write
it in every run, always last, always present — nothing for the owner to assemble
by hand.

```bash
git add src/proc.ts src/proc.test.ts && git commit -m 'refactor(proc): collect subprocess output in one place' -m $'- one run()/runJson() instead of nine call sites\n- a zero-exit failure is now caught rather than reaching JSON.parse' && git log --oneline -3
```

The quoting rules are load-bearing. The shell is zsh:

- **Never double-quote a `-m` value.** Drafted messages routinely contain
  backticks and `$`, and a double-quoted string would run the backticks as
  command substitution and expand the `$` — silently committing something other
  than what was reviewed.
- **Subject in ordinary `'...'`; body paragraphs in `$'...'`** with `\n`
  between lines, **hard-wrapped at 90 characters**. `body-max-line-length` is
  100 and a `-m` value is passed through as one unwrapped line, so a plain
  `-m 'long paragraph…'` fails the hook even though the prose is fine. `$'...'`
  expands backslash escapes only — not variables, not backticks.
- **An apostrophe ends either quoting form early.** Prefer rephrasing over
  escaping ("the board's cards" → "the cards on the board"); use `'\''` only
  when the phrasing genuinely cannot change.
- **Avoid `!`** — interactive zsh history-expands it even inside double quotes.
  Reword rather than escape.
- **Spell out explicit paths per `git add`.** Never `git add -A` or `git add .`
  in a split, since that defeats the separation. For a single-commit plan over
  an already-correct index, skip `git add` entirely.
- **Enact a split if one was recommended:** lead with `git reset` to unstage
  everything, then `git add <paths> && git commit -m '...'` per commit, in
  landing order. `git reset` without `--hard` only unstages — it never touches
  working-tree content — so the chain is safe to paste as-is.
- **The fenced message and the one-liner must say exactly the same thing**,
  differing only in line wrapping. If they drift, the fenced block is
  authoritative.
- Hook failures are expected and fine: `&&` means a rejection stops the chain
  before any later commit lands. Say so in a few words when the plan has more
  than one commit, so a partial result isn't a surprise.
- Keep both forms even when the message is long. A bare `git commit` with no
  `-m` is the comfortable path for editing in place.

**Scope is the commit plan, not the advisory findings.** Convention concerns are
file edits, not git operations, and can't live in the chain. If any are
outstanding, say in one sentence that the command commits the tree as it stands
and the flagged items are unaddressed. If the owner wants them fixed, make the
edits first, then regenerate the command against the new state.

## No attribution

**No `Co-Authored-By`, no "Generated with", no agent attribution, ever** — in a
commit message or a PR description. This deliberately overrides the default
attribution lines added elsewhere. Where a repo sets its attribution fields to
empty in `.claude/settings.json`, the prose and the setting must stay in step.

A commit message describes the change and nothing else. Authorship belongs to
whoever runs `git commit`.

## First commit in a new repository

No history means no style to match, and the whole tree is one commit's worth of
content. Suggest a **single** commit rather than an invented archaeology of
twenty retrospective ones — the history starts here.

**Type it `feat:`, not `chore:`.** Verified against a real commit-analyzer: a
history containing only `chore: initial commit` returns **no release**, so the first push would publish nothing and the 1.0.0 the owner is
expecting would never appear. `feat:` returns a release, and semantic-release
floors a first release at 1.0.0. The subject also becomes the first line of the
generated release notes, so it should read as a description of the project
rather than as "initial commit".

## Rules

- Never reword or amend an existing commit.
- Keep messages short. The owner reads the diff; the message explains intent,
  not content.
- Omit a scope rather than invent one. Use the profile's list where it has one.

## What this is not

It doesn't decide what to build (`feature-definition`), build it
(`feature-work`), or review code quality (`/code-review`) — it groups and
describes what is already there. It never pushes, and it never commits unless
`feature-work` established that authority for this specific work item.
