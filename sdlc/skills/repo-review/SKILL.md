---
name: repo-review
description: Assesses an existing repository interactively and produces a findings list: tooling against the stack, stale local skills, whether the board is wired up, whether the profile and CLAUDE.md still describe the repo. Use to review how a project is set up, when bringing a repo onto these practices, when skills have drifted, or periodically. Findings and cards only; never fixes.
---

# Repo review

A review of the repository *as a project*, not of its code. Code review is
`/code-review`; this is the pass over everything around the code.

Interactive by design. Half the findings are only findings if the owner agrees
they are: a deviation from the stack can be a deliberate choice, and this
skill's job is to tell those apart rather than flag every difference as drift.

## Before starting

Read `.claude/sdlc.md`; if it doesn't exist that is the first finding and
`project-setup` writes it, but run the review anyway. Read `CLAUDE.md` in full
and the decision log: flagging a settled decision as drift is how a review
loses its credibility.

Then **run `sdlc doctor --format findings`**. It produces the mechanical half of
this review in the findings template: profile fields against the template,
decision IDs that resolve, a second linter or formatter, Biome settings left
implicit, a linter that cannot fail, hooks committed but not installed, an
unpinned release preset, a tracked `.scratch/`, checklists in markdown,
workflows named in CLAUDE.md that don't exist, unpinned or unhardened actions,
Dependabot, the PR template, the coverage threshold, the SDLC block, a README
that opens with clone-and-install, local skills that duplicate shared ones.
Don't re-derive any of it by reading. What follows is the judgment the tool
cannot make.

**Pick each remaining check's method from what the claim is made of**
([`verification.md`](../../references/verification.md)): grep for enumerable
things, read the whole file set for language, run for behaviour. Whether a
skill description still matches how work is asked for, whether CLAUDE.md still
describes this repo, whether a reference page tells the truth: those are
language, and a term list passes while the claim fails.

## The passes

Gather everything, then take it to the owner in one round.

### 1. Classify each tooling difference

For every stack difference `doctor` reported, decide with
[`stack.md`](../../references/stack.md)'s "How a difference gets classified":
**deliberate** (recorded; not a finding, but check the entry still describes
reality), **forced** (the framework requires it; record it if it isn't), or
**inherited** (arrived with a dependency, never chosen; the real target). Check
what each script actually invokes, not what its name suggests. For a Biome
setting left implicit, the finding is "not recorded", not "wrong"; indentation
and quote style are the two that most often diverge.

Ask whether the migration regime was decided or merely never hit a rename, and
whether code reads a defaulted field from disk that only exists in memory.

### 2. The accessibility bar

For a repo with a visual surface, against [`targets.md`](../../references/targets.md):
are the targets declared, and does every declared tier actually get rendered? Is
the level AA or better, and is it enforced (contrast tests over the tokens and
`axe` in the gate) rather than asserted? A CLAUDE.md that states AA with neither
is asserting a bar it does not hold; report it that way.

### 3. Skills: duplicates and drift

The reason this plugin exists. `doctor` listed the local skills; now **read
each in full, and the shared skill it might duplicate.** "Superseded" is a claim
about what two documents say, so a four-line peek at the frontmatter cannot
support it. Classify each as **superseded** (delete it; anything it has that the
shared one lacks is a change to the shared skill), **thin layer** (project
specifics that belong in the profile; fold and delete), or **genuinely local**
(depends on this project's own assets; keep, and check its pointers resolve).
Check descriptions too: a skill written for an older vocabulary silently stops
triggering.

### 4. The board

Read it via `sdlc board fields` and `sdlc board items`. Are the profile's
columns the board's real `Status` options? Is the repo's issue tracker disabled
where the backlog is a private board? Does anything look abandoned: a card in
`In progress` with no work, a parked card whose blocker has cleared?

### 5. Structure and the documents

Establish which of [`repo-structure.md`](../../references/repo-structure.md)'s
three shapes this is **before** judging anything inside it. Is the shape in the
decision log? For a monorepo: do the docs-site scripts carry their `docs:`
prefix, and does the Dockerfile `COPY` every workspace?

Then the documents, against [`documentation.md`](../../references/documentation.md):
does CLAUDE.md still describe this repo (check the named files, scripts and
"there is no X any more" claims)? Is each document written for its own
audience? Does CLAUDE.md duplicate README or CONTRIBUTING? Does CONTRIBUTING get
a developer from clean clone to passing tests without asking anyone? Is the
reference documentation still true, checked against the code rather than read
for plausibility? Does storage warrant a `docs/data-model.md`, and do its
entities still resolve?

### 6. CLAUDE.md against the shared practices

The pass most likely to be skipped because CLAUDE.md reads fine on its own.
[`authority.md`](../../references/authority.md)'s test: *would this sentence be
true of a different repo on these practices?*

- **Yes, and a shared reference says it**: redundant. Propose removing it and
  name the reference, so the owner can check the shared version actually
  covers it. Don't propose deleting a rule because a skill restates it;
  CLAUDE.md wins on conflict, and a rule in both is belt and braces where the
  repo depends on it.
- **Yes, but nothing shared says it**: the valuable case. Propose it as a
  change to the shared reference.
- **No**: it stays. This is what CLAUDE.md is for.

**Is the deviation list true in both directions?** `doctor` checked that every
listed ID resolves. The judgment is: does each entry still describe reality, is
every deviation in the repo on the list (each finding from passes 1 to 5 is a
candidate, and only the owner can say whether it was a choice or an accident),
and does a profile field disagree with the list (the list wins)? **Does any
deviation belong in the shared reference instead?** A deviation that recurs
across the fleet is the practice, and the reference now documents something
nobody does.
Report this pass as a proposed diff to CLAUDE.md; a concrete edit is easier to
agree to than a description of one.

### 7. CI and release

`doctor` reported the mechanical gaps. The judgment: is the coverage gate
unset or deliberately waived (ask); does Checkov apply (only with
infrastructure as code) and Semgrep (only with untrusted input, auth,
subprocess execution or templating; a scanner with nothing to scan trains
people to ignore it); do CI's tool versions come from the same source of truth
as local dev; does `release:dry` classify the history the way the owner
expects?

## Take it to the owner

One round, grouped, with a recommendation each. Use `AskUserQuestion` for what
is genuinely the owner's call: anything that would change tooling, delete a
skill, or touch the board's structure. Every finding is in the shape of
`templates/findings.md`, and its `Class` is the separation that matters:
**confirmed** (verified, with what you ran), **needs a decision** (might be
deliberate), **not a finding** (looked wrong and isn't; say so rather than
dropping it).

## Output

The findings list, each with a `Severity` and a `Destination`. Anything that
needs scoping goes to `feature-definition`; anything small goes on the board as
a one-line card. **Don't fix findings inline**, with one exception: a wrong
profile is corrected as part of the review, because every other skill reads
it. Where a deviation was deliberate and unrecorded, the fix is an addition to
the deviation list plus a decision-log entry in the same change.

## What this is not

It doesn't review code (`/code-review`), doesn't fix what it finds
(`feature-work`), doesn't scaffold a repo or write its profile
(`project-setup`), doesn't define the stack
([`stack.md`](../../references/stack.md) does), and doesn't create or
restructure a board (`project-board`). It never deletes a skill or changes
tooling without the owner having agreed to that specific change.
