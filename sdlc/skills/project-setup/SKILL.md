---
name: project-setup
description: Scaffolds a new repository onto the preferred stack and writes or rewrites the .claude/sdlc.md profile every other skill reads. Use when starting from nothing, when asked what stack or tooling to choose, when a profile is missing or stale, or when another skill cannot find one. Writes files; repo-review assesses an existing repo.
---

# Project setup

Two jobs. The first is the stack, which is mostly already decided, so this
skill records what was chosen and why rather than evaluating it afresh. The
second is `.claude/sdlc.md`, the per-repo profile that lets the shared delivery
skills work on a repo without hardcoding its commands.

**The profile is the load-bearing part.** `feature-work`, `prep-commit`,
`visual-review`, `card-contract` and the `sdlc` tool all read it. Without it
they guess commands, and a guessed `pnpm check` in a Bun repo is the exact
failure this profile exists to prevent.

## Part 1: the stack

The stack is in [`stack.md`](../../references/stack.md): the table of settled
choices, the five lessons to check rather than assume, and how to tell a
deliberate difference from an inherited one. Read it before answering any "what
should we use for X" question and before writing a profile's Commands section.
You may deviate from it. Record each deviation as a decision-log entry
(`decision-log`) when the choice is made, not when someone later reads
`package.json`.

Five more references, each shared with `repo-review`:

- [`repo-structure.md`](../../references/repo-structure.md): three shapes
  (single app, monorepo server+web, monorepo platform app) and what stays out of
  a repo. **Pick the shape first.** It is the choice most expensive to reverse
  and the one most often assumed rather than decided, so it goes in the decision
  log with its reason.
- [`style.md`](../../references/style.md): the Biome settings to set explicitly,
  the judgment-call conventions no linter checks, and how prose should read.
  Don't copy a `biome.json` from whichever repo is nearest without checking
  which choice you've picked up, and pin the linter's **severity**, not just its
  rule set, because `biome ci` exits 0 on a warning.
- [`ci-cd.md`](../../references/ci-cd.md): the pipeline shape, the coverage
  gate, the Dependabot config, the PR template, and when Semgrep or Checkov
  apply. **Copy `templates/ci/ci.yml`, `templates/ci/dependabot.yml` and
  `templates/ci/pull_request_template.md` into `.github/` as part of setup**,
  pin the actions, and fill the placeholders; all are far cheaper to add before
  there is history than after.
- [`documentation.md`](../../references/documentation.md): who each document is
  for, and the rule that **`README.md` is not for developers**; cloning and
  building punches out to `CONTRIBUTING.md`.
- [`targets.md`](../../references/targets.md): the viewport tiers, custom device
  targets, and the accessibility bar. **WCAG 2.2 AA is the baseline for anything
  with a visual surface**; a project may declare AAA criteria by name and may not
  declare less.

### The hooks come with the plugin

Enabling `sdlc` installs three hooks in every session: a `PreToolUse` git
guard that denies pushes, tags, releases, PRs, repo issues, history rewrites and
blanket staging; a `PostToolUse` hook that formats each written file with the
project's Biome (resolved through `mise exec` where mise pins it); and a
`SessionStart` hook that puts the tool on PATH. The guard catches a cooperative
agent's mistakes; it is one of three layers, so **keep the repo-level
`.claude/settings.json` deny list** (`Bash(git push *)`, the `gh pr` verbs, and
`Bash(git commit *)` under `read-only`), and the engineer's review of the push
is the third. Record `Format on write: sdlc plugin hook`, or `none` where the
repo pins Biome its own way and runs its own hook, which switches the plugin's
off.

### Write the SDLC block into CLAUDE.md

`templates/sdlc-block.md` is the exact text;
[`authority.md`](../../references/authority.md) is why. **Write it when
scaffolding.** CLAUDE.md is always in context and `.claude/sdlc.md` is only read
when a skill triggers, so without the pointer a session that triggers no skill
never learns the profile exists.

Keep it a pointer, not a summary. Restating the shared practices in CLAUDE.md is
the duplication the block exists to prevent, and `repo-review` flags it.

**Populate the deviation list while you write the profile.** Every field where
this repo differs from a shared default goes on the list as one line with a
decision-log ID: a formatter setting, a dropped target tier, `read-only` commit
authority, a missing board column. The list must be exhaustive, because its
whole value rests on "anything not listed follows the shared default" being
true. Write the list, the decision-log entries behind it and the profile fields
in the same change. `authority.md` has the division of who holds what, and the
rule for a deviation that turns out not to be local.

### Scaffold the ignore entries

`.gitignore` carries `.scratch/` from the first commit. The `prototype` skill
writes there, and [`repo-structure.md`](../../references/repo-structure.md)
permits the directory **only** while it is ignored; tracked, it is the ticket
directory the practice bans.

### Verify the setup

A new repo is not set up until these are true, each verified rather than
assumed from a config file:

1. `sdlc gate` passes.
2. `sdlc commit-check --message 'bogus: no such type'` is rejected, and
   `sdlc commit-check --message 'feat!: x'` reports a major under both presets,
   which it only does when `.releaserc.json` pins `"preset":
   "conventionalcommits"`; under semantic-release's default a `feat!:` cuts no
   release at all.
3. `sdlc profile lint` passes on the profile you wrote, and `sdlc doctor`
   reports nothing you did not decide.

A pipeline is not set up until CI has failed once on purpose, and **the agent
does not push**, so this step belongs to the owner. Hand over the two commands
and ask them to run it:

```bash
# for the engineer to paste; the agent never runs a push
git switch -c ci-smoke-test && echo 'let x=1' >> <a linted file> \
  && git add <that file> && git commit -m 'test: deliberate lint failure' \
  && git push -u origin ci-smoke-test
```

Then confirm the job went red and record `CI observed failing: yes` in the
profile. A workflow nobody has seen fail is a workflow nobody knows is wired up.

## Part 2: write the project profile

`.claude/sdlc.md` is short, factual, and has no prose. Start from
`templates/profile.md` and fill it in from what the repo actually
does. The headings and labels are a contract; keep them exactly, and write
`none` rather than deleting a line. **Verify every command before writing it
down.** A profile claiming `pnpm check` for a Bun repo is worse than no profile,
because the skills that read it will trust it.

```bash
# the commands, from the real task definitions, not from memory
mise tasks 2>/dev/null || jq -r '.scripts' package.json

# the board's real coordinates and its real column names
# (via the project-board skill; never hardcode option ids)

# whether the commit hook is actually installed in this clone
git config core.hooksPath
```

Three fields decide how the delivery skills behave, so get them right:

- **`Commit authority`**: `ask-per-item` or `read-only`. With `ask-per-item`,
  the default, `feature-work` asks at the start of each work item whether it may
  commit. With `read-only` the answer is permanently no and it does not ask.
  Pushing, PRs, tags and releases stay denied under both.
- **`Visual surface`**: the command that renders this project so a human can
  look at it, or `none`. `none` means `visual-review` doesn't apply. A repo with
  a UI and `none` here is a bug in the profile, and `sdlc profile lint` warns
  when it sees one.
- **`Decision log`**: path and ID format. Skills cite decision IDs; if the path
  is wrong they will cite into a file that doesn't exist.

Finish with `sdlc profile lint`. Then say the profile exists and name the three
fields above explicitly, so a wrong default gets caught now rather than
mid-build.

## Bringing an existing repo onto this

Write the profile first, describing the repo **as it is today**, including the
parts that don't match the stack. A profile is a description, not an
aspiration. Run `sdlc profile lint`; an older profile that carries `Check (the
gate)` is read as `Check (full)` and should be renamed while you are in it.

Then hand over to `repo-review`, which owns the assessment: it compares the repo
against the stack, produces a findings list, and turns it into cards. Don't do
that assessment here, and don't fix what it finds as part of a setup pass. A
tooling migration riding along inside an unrelated change is how a repo ends up
running two formatters. Come back only to rewrite the profile once a card lands
and the repo's real commands change.

## What this is not

It doesn't review how a repo is set up (`repo-review`), doesn't record the
reasoning behind a choice (`decision-log`), and doesn't choose a design system
(`design-system`). It never changes a repo's tooling as a side effect of writing
a profile; the profile describes, cards change.
