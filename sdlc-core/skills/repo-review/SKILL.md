---
name: repo-review
description: Assesses a repository that already exists, interactively, and produces a findings list — tooling against the preferred stack, duplicate or stale skills, whether the GitHub Projects board is really wired up, whether the project profile still matches reality, and whether CLAUDE.md still describes the repo it sits in. Use to review how a project is set up or wired, when bringing an existing repo onto these practices, when skills have drifted between projects, or periodically on a long-running project. Produces findings and cards only — it never fixes what it finds, and never scaffolds a repo (`project-setup` does that).
---

# Repo review

A review of the repository *as a project*, not of its code. Code review is
`/code-review`; this is the pass over everything around the code — tooling,
hooks, CI, the board, the skills, the documents that claim to describe it.

Interactive by design. Half the findings here are only findings if the owner
agrees they are — a deviation from the stack can be a deliberate choice, and
this skill's job is to tell those apart rather than flag every difference as
drift.

## Before starting

Read `.claude/sdlc.md`. If it doesn't exist, that is the first finding and
`project-setup` writes it — but run the review anyway, because its output is
most of what the profile needs.

Read `CLAUDE.md` in full, and the decision log. Many apparent findings are
already settled decisions, and flagging a settled decision as drift is how a
review loses its credibility.

## Pick each check's method before running it

[`references/verification.md`](../../references/verification.md) has the
deciding question. Grep verifies tokens — a package name, a pinned SHA, a config
key, a decision ID. Reading verifies language.

This matters across every pass below, not just the first. Passes 1, 2 and 7 are
mostly token-shaped and grep is right for them. **Passes 3, 5 and 6 are not** —
whether a skill description still matches how work is asked for, whether
CLAUDE.md still describes this repo, whether a reference page still tells the
truth. For those, a term list will pass while the claim fails, because the list
can only contain what you already thought of.

And check the file set: the files you search must be the files your finding
names.

## The passes

Work through these in order. Gather everything first, then take it to the owner
in one round — not seven separate questions as each one surfaces.

### 1. Tooling against the stack

Read [`references/stack.md`](../../references/stack.md) — the table to compare
against, and its "How a difference gets classified" section, which is the whole
difference between a finding and a fact. Every difference is **deliberate**
(recorded, not a finding), **forced** (the framework requires it), or
**inherited** (arrived with a dependency, never chosen).

Inherited is the real target, and the reason is in that file: `vite-plus` brings
`oxlint` and `oxfmt` in its `bin`, so a repo can be running a second linter and
a second formatter it never opted into. **Check what each script actually
invokes, not what its name suggests.**

```bash
jq -r '.scripts | to_entries[] | "\(.key)\t\(.value)"' package.json
grep -rn "oxlint\|oxfmt\|eslint\|prettier" package.json vite.config.* 2>/dev/null
```

Also check: does the CI lint step actually fail on a lint error? A linter
running on stock defaults that classifies everything as a warning exits zero on
a `debugger` statement, and the repo looks green while nothing is enforced.
Verify by reading the script, not the workflow's step name.

Then compare `biome.json` against
[`references/style.md`](../../references/style.md)'s Part 1. Two things to
report, which are different findings:

- **Settings left implicit.** A value relying on Biome's default reformats the
  whole repo the next time that default changes, burying whatever real change
  rides along. Recommend setting it explicitly.
- **A deviation from the recommendation.** Fine as a choice, a problem as
  drift. Check the decision log before reporting it: if the choice is recorded,
  it is a choice. If not, the finding is "not recorded", not "wrong" — and
  indentation and quote style are the two that diverge in practice.

```bash
python3 -c "import json;d=json.load(open('biome.json'));print(d.get('formatter'),d.get('javascript',{}).get('formatter'))"
```

**Is the migration regime declared?** `stack.md` has the four, and this is the
one most often absent rather than wrong — a project on "schema defaults only"
usually never decided that, it just hasn't hit a rename yet. Two things to
report:

- **No regime in the profile**, where the store is non-trivial. The finding is
  that nobody has decided, not that the answer is wrong.
- **Code assuming a default is on disk.** A default applies in memory at parse
  time; where boot-time backfill walks only top-level fields, a nested field is
  in-memory-only until that entry is next written. Code reading such a field
  from disk works in tests and fails on an untouched real file.

### 2. Hooks, the gate, and the accessibility bar

- **Is there a format-on-write `PostToolUse` hook** in the committed
  `.claude/settings.json`? `references/ci-cd.md` has the one to copy. Absence is
  the common case and a real finding: without it, formatting churn lands in the
  diff at commit time and the pre-commit hook rewrites files after the diff was
  read. Absence is common; check rather than assume.
- `git config core.hooksPath` — is the hook dispatcher actually installed in
  *this* clone, or only committed? A hook that nobody ran the install step for
  protects nobody, which is why the same checks belong in CI as a backstop.
- Does the `commit-msg` hook actually reject a malformed message? Test it
  without committing:
  ```bash
  echo 'bogus: no such type' | bunx commitlint
  ```
- Does the gate command in the profile exist and pass right now? Run it.

Then, for any repo with a visual surface, check that its declared bar is
actually enforced rather than asserted — see
[`references/targets.md`](../../references/targets.md):

- **Are the device targets declared at all?** An undeclared tier is the one
  that breaks, because nothing renders it and nobody looks at it. A repo with a
  breakpoint in its CSS and no targets in its profile is the common case.
- **Does every declared target actually get rendered?** A tier named in the
  profile with no screenshot project, no viewport, and no manual review step is
  a claim, not a target.
- **Is the accessibility level declared, and is it AA or better?** Below AA is
  not an available answer.
- **Is it enforced?** Contrast tests over the token set, and `axe` across both
  colour modes, both in the gate. A repo that states WCAG AA in its CLAUDE.md
  and has neither is asserting a bar it does not hold — report it that way.

### 3. Skills — duplicates and drift

The reason this plugin exists. Across projects the same skill gets copied,
then diverges, and the best version of each is no longer in any one repo.

```bash
# enumerate them first — the list, not a sample of their contents
ls -d .claude/skills/*/ 2>/dev/null
```

Then **read each local skill in full, and the shared skill it might duplicate.**
"Superseded" is a claim about what two documents say, so a four-line peek at the
frontmatter cannot support it: the thing that makes a local copy worth keeping
is usually a specific buried in its body. Enumerate files, not terms.

For each project-local skill, classify it:

- **Superseded** — a shared skill now covers it. Delete the local copy; it will
  drift the moment the shared one improves. If the local copy has something the
  shared one lacks, that is a change to the shared skill, not a reason to keep
  two.
- **Thin layer** — it exists only to hold project specifics. Those belong in
  `.claude/sdlc.md`, not in a skill. Fold it in and delete it.
- **Genuinely local** — it depends on this project's own assets: a bundled
  script, a manifest of project-specific judgment calls, a design file path.
  Keep it, and check it still points at things that exist.

Check the descriptions too. A skill is only invoked if its `description`
matches how the work actually gets asked for — a description written for an
older vocabulary silently stops triggering.

### 4. The board

The thing most likely to be assumed rather than verified.

- Does the board exist, and is it the one the profile names? Read it via
  `project-board` — `list_projects`, then `list_project_fields`.
- Are the profile's column names the board's *real* current `Status` options?
  Renaming a column changes its option ids, and any hardcoded id is now wrong.
- Is there still a `TODO.md`, or a markdown checklist under another name, that
  has quietly become a second backlog? Follow-up work parked in a file is work
  nobody will see again.
  ```bash
  grep -rln "^\s*- \[ \]" --include='*.md' . | grep -v node_modules
  ```
- Is the repo's own issue tracker disabled, where the backlog is meant to be a
  private board? An open tracker on a public repo is where a candid card ends up
  world-readable by accident.
- Does anything on the board look abandoned — a card in `In progress` with no
  corresponding work, or a `Backlog` card whose reason for being parked has
  since cleared? A parked idea whose blocker has gone should be un-parked
  explicitly, not rediscovered from scratch later.

### 5. Structure and the documents

Compare the layout against
[`references/repo-structure.md`](../../references/repo-structure.md). Establish
which of the three shapes this repo is **before** judging anything inside it — a
detail that is wrong for a monorepo is often correct for a single app, and a
review that gets this backwards produces confident nonsense.

- Is the shape recorded in the decision log? Usually it isn't, because it was
  never decided out loud. That is a finding on its own.
- Are the things that deliberately stay out of a repo actually out — no
  `TODO.md` under any name, no ticket directory, no committed `CHANGELOG.md`, no
  generated native directories?
- For a monorepo: do the docs-site scripts still carry their `docs:` prefix, and
  does the Dockerfile have `COPY` lines for every workspace? Neither
  auto-corrects, and both fail quietly.

Then the documents:

- Does CLAUDE.md still describe this repo? Check the specific claims — a named
  file, a script, a layering rule, a "there is no X any more". These rot
  quietly and are cited as authority.
- **Is each document written for its own audience?** Compare against
  [`references/documentation.md`](../../references/documentation.md). The
  common failure is a README whose first screen is `git clone` and
  `bun install` — that is CONTRIBUTING's content, and it is irrelevant to
  almost everyone who opens a README. Check the inverse too: a CONTRIBUTING
  explaining what the product is for.
- Does CLAUDE.md duplicate README or CONTRIBUTING? Each owns different content.
  Duplicated content drifts apart and then contradicts itself, and CLAUDE.md is
  the copy cited as authority.
- **Does CONTRIBUTING get a developer from clean clone to passing tests without
  asking anyone?** Specifically: the `mise install` step, the hook-install
  command, and the scripts table. A missing hook-install line is the common gap,
  and it means contributors silently run without the hooks the repo assumes.
- **Is the reference documentation still true?** The pages that mirror code —
  env vars, config fields, data schema, routes — are the ones that rot. Check a
  few of them against the code rather than reading them for plausibility.
- **Does storage warrant a `docs/data-model.md`, and is there one?** Anything
  with relations, event payloads, projections or a migration history does. Where
  one exists, check its entities still resolve to real tables and its diagrams
  still match.

### 6. CLAUDE.md against the shared practices

A separate pass from the one above, and the one most likely to be skipped
because CLAUDE.md reads fine on its own. The questions, in order:

**Does it carry the SDLC block?** `references/repo-structure.md` has the exact
text. Without it, a session that triggers no skill never learns
`.claude/sdlc.md` exists and starts guessing commands — CLAUDE.md is always in
context, the profile is not. **A missing block is a finding on every repo that
has installed the plugins**, and it is the cheapest one to fix.

**What has become redundant?** Once the plugins are installed, much of a mature
CLAUDE.md is restating them. Use the test from `repo-structure.md`: *would this
sentence be true of a different repo on these practices?*

- **Yes, and a shared reference already says it** — redundant. Propose removing
  it, and say which reference covers it so the owner can check the shared
  version actually does.
- **Yes, but nothing shared says it** — this is the valuable case. The sentence
  is a shared practice that hasn't been captured yet. Propose it as a change to
  the shared reference, not as a deletion.
- **No** — it stays. This is what CLAUDE.md is for.

Two cautions, both of which have a real cost if ignored:

- **Don't propose deleting a rule because a skill restates it.** CLAUDE.md wins
  on conflict and the skills say so; a rule that exists in both is belt and
  braces, not duplication, where the repo genuinely depends on it. Redundancy
  is a sentence that adds nothing, not one that agrees.
- **Check the shared version is actually equivalent before proposing removal.**
  A generalised shared rule sometimes drops the specific that made the local one
  useful. If so, the fix is to put the specific back into the shared reference.

**Is the deviation list there, and is it true?** `repo-structure.md` has the
shape: an exhaustive list under the SDLC block, one line each with a
decision-log ID, whose entire value rests on "anything not listed follows the
shared default" being accurate. Check it in both directions, because the two
failures look nothing alike:

- **A deviation in the repo that is not on the list.** Every finding from
  passes 1–5 is a candidate — an undocumented formatter setting, a dropped
  target tier, a missing `In progress` column, an accessibility bar asserted
  but not enforced. Each is either a choice that was never written down, or a
  genuine accident. **Ask which.** That question is the whole point of the list,
  and only the owner can answer it.
- **An entry on the list that is no longer true.** A deviation that has since
  been reconciled, or one whose decision ID doesn't resolve. A stale entry is
  worse than a missing one: it tells the next reader to expect a difference that
  isn't there.

**Do CLAUDE.md, the profile and the decision log agree?** The division is in
`repo-structure.md` — CLAUDE.md holds the list and is authoritative, the log
holds the why, the profile holds the operational fields. Three checks:

- Every entry on the list has a decision-log entry that resolves and actually
  describes it.
- Every profile field that encodes a deviation — `Commit authority`, a target
  tier, an accessibility level, a missing column — has a matching list entry.
  **A profile field disagreeing with the list is a finding**, and the list wins.
- The profile has no parallel deviations section. If someone has added one, that
  is the duplication to remove, not a second record to keep in sync.

**Does any deviation belong in the shared reference instead?** This is the
finding worth most, and the one that needs knowledge from outside this repo's
files. A deviation several repos carry is no longer an exception. It is the
practice, and the reference now documents something nobody does. Say so, and
propose changing the reference and deleting the local note from every repo
carrying it, rather than recording one more copy.

Two smaller checks belong in this pass as well:

- Are the deliberate gaps still gaps? One that has been fixed should have had
  its bullet removed.
- Do the permission rules in `.claude/settings.json` match the prose? Where
  CLAUDE.md says Claude never commits and settings denies `git commit`, the two
  must stay in step — if either changes alone, one of them is lying.

Report this pass as a proposed diff to CLAUDE.md, not as a list of observations:
it is far easier to agree to a concrete edit than to a description of one. Where
the answer is "this was deliberate, nobody wrote it down", the diff is an
addition to the deviation list plus a decision-log entry, and both land in the
same change — never as a card for later. See `decision-log`.

### 7. CI and release

Compare against [`references/ci-cd.md`](../../references/ci-cd.md). Beyond the
pipeline shape, five things that are usually missing rather than wrong:

- **The coverage gate.** 80% per workspace, enforced in the runner's own config
  so it exits non-zero itself. Reporting-only is a deviation, not the default.
  Expect to find it simply unset rather than deliberately waived, and ask the
  owner which it is.
- **Dependabot**, covering `github-actions` as well as the package manager.
  Pinned SHAs don't update themselves.
- **A PR template.** `references/ci-cd.md` has one to copy.
- **Checkov**, if the repo deploys infrastructure as code — and *not* if it
  doesn't.
- **Semgrep**, if it handles untrusted input, auth, subprocess execution or
  templating. A scanner on a project with nothing to scan trains people to
  ignore its output, so absence here is often correct.

**Check that every workflow CLAUDE.md names actually exists.** A documented
`release.yml` that isn't there means either the release pipeline is gone or the
docs describe an intention — and both are worth knowing. Read the directory,
don't trust the prose.

```bash
ls -1 .github/workflows/ 2>/dev/null
grep -oE '[a-z-]+\.yml' CLAUDE.md | sort -u
```

- Are third-party actions pinned to commit SHAs rather than tags?
- Do the tool versions in CI come from the same source of truth as local dev,
  or have they drifted?
- `release:dry` — does the current history classify the way the owner expects?
  An expected release that never arrives is the confusing outcome.

## Take it to the owner

One round, grouped, with a recommendation each — not a list of neutral
observations. Use `AskUserQuestion` for the ones that are genuinely the
owner's call: anything that would change tooling, delete a skill, or touch the
board's structure.

Separate clearly:

- **Confirmed findings** — verified against the real repo, with what you ran.
- **Needs a decision** — a difference from the stack that might be deliberate.
- **Not a finding** — something that looked wrong and isn't. Say so rather than
  silently dropping it; the owner may disagree with your reading.

## Output

A findings list, each one confirmed and classified. Then:

- Anything that needs scoping goes to `feature-definition`.
- Anything small and obvious goes on the board as a one-line card.
- **Don't fix findings inline as part of the review.** A tooling migration that
  rides along inside an unrelated change is exactly how a repo ends up running
  two formatters. Findings become cards; cards get worked.

The one exception is the project profile itself: if the review found the
profile wrong, correcting it is part of the review, because every other skill
is reading it.

## What this is not

It doesn't review code (`/code-review`), doesn't fix what it finds
(`feature-work`), doesn't scaffold a repo or write its profile
(`project-setup`), doesn't define the stack (`references/stack.md` does), and
doesn't create or restructure a board (`project-board`). It never deletes a
skill or changes tooling without the owner having agreed to that specific
change.
