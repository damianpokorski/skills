---
name: project-setup
description: Scaffolds a new repository onto the preferred stack, and writes or rewrites the `.claude/sdlc.md` project profile that every other SDLC skill reads. Use when starting a project from nothing, when asked what stack or tooling to choose, when a profile is missing or has gone stale, or when another SDLC skill reports it cannot find one. This skill writes files; it does not assess a repo that already exists — `repo-review` does that and hands back findings.
---

# Project setup

Two jobs. The first is the stack — which is mostly already decided, so this
skill is a record of what was chosen and why, not a fresh evaluation each
time. The second is `.claude/sdlc.md`, the per-repo profile that lets the
shared delivery skills work on a repo without hardcoding its commands.

**The profile is the load-bearing part.** `feature-work`, `prep-commit`,
`visual-review` and `definition-of-done` all read it. Without it they fall
back to guessing commands, and a guessed `pnpm check` in a Bun repo is the
exact failure this profile exists to prevent.

## Part 1 — The stack

The stack itself is in [`references/stack.md`](../../references/stack.md) —
the table of settled choices, the four that were paid for the hard way, and how
to tell a deliberate difference from an inherited one. Read it before answering
any "what should we use for X" question, and before writing the Commands
section of a profile.

`repo-review` reads the same file. Neither skill owns it, which is deliberate:
the stack is reference data, not a procedure, and both a greenfield setup and a
drift check need it.

Deviating from it is allowed. Doing so silently is not — a deviation is a
decision-log entry (`decision-log`) with its reason, written when the choice is
made rather than discovered later by someone reading `package.json`.

### Structure, style, pipeline, targets and docs

Five more references, same arrangement — shared with `repo-review`, neither
skill's property:

- [`references/repo-structure.md`](../../references/repo-structure.md) — three
  recommended shapes (single app, monorepo server+web, monorepo platform app),
  the root files every shape carries, and what deliberately stays out of a repo.
  **Pick the shape first.** It is the choice most expensive to reverse and the
  one most often assumed rather than decided, so it goes in the decision log
  with its reason.
- [`references/style.md`](../../references/style.md) — the Biome settings to
  set explicitly, and the judgment-call conventions no linter checks. Don't copy
  a `biome.json` from whichever repo is nearest without checking which choice
  you've picked up.
- [`references/ci-cd.md`](../../references/ci-cd.md) — formatting enforcement in
  three layers, the pipeline shape, the 80% coverage gate, the Dependabot config,
  the PR template to copy, and when Semgrep or Checkov are worth adding.
  **Scaffold the workflows, the Dependabot config, the PR template and the
  format-on-write hook as part of setup** — all four are far cheaper to add
  before there is history than after.
  **The format-on-write `PostToolUse` hook is the one most often missing.**
  Without it, formatting churn surfaces at commit time mixed into the real diff,
  and the pre-commit hook rewrites files after the diff was read — so what was
  reviewed and what lands differ. Copy it verbatim from that reference into the
  **committed** `.claude/settings.json`.
- [`references/documentation.md`](../../references/documentation.md) — who each
  document is for, and the rule that **`README.md` is not for developers**:
  consumers want what it is and how to run the released artifact, so clone-and-
  build punches out to `CONTRIBUTING.md`. Also when a `docs/data-model.md` is
  warranted and what goes in it.
- [`references/targets.md`](../../references/targets.md) — the viewport tiers
  and their thresholds, custom device targets, and the accessibility bar. **WCAG
  2.2 AA is the baseline for anything with a visual surface**; a project may
  declare AAA, and may not declare less. Build to it rather than deferring it —
  retrofitting contrast and focus behaviour costs far more than getting it right
  first.

### Write the SDLC block into CLAUDE.md

`references/repo-structure.md` has the exact text. **Write it when scaffolding**
— it is what makes everything else discoverable. CLAUDE.md is always in context;
`.claude/sdlc.md` is only read when a skill triggers, so without the pointer a
session that triggers no skill never learns the profile exists and starts
guessing commands.

Keep it a pointer, not a summary. Restating the shared practices in CLAUDE.md is
the duplication the block exists to prevent, and `repo-review` will flag it.

**The block includes a deviation list, and writing the profile is when it gets
populated.** Every field where this repo differs from a shared default — a
formatter setting, a dropped target tier, `read-only` commit authority, a
missing board column — goes on the list as one line with a decision-log ID. The
list is exhaustive by construction: its whole value is that *anything not
listed follows the shared default* is true, so a list that is merely indicative
is worse than none.

Write all three in the same change — the list, the decision-log entries behind
it, and the profile fields. Not as a follow-up card: the gap between the repo
changing and the record catching up is exactly when the two sources of truth
diverge. `repo-structure.md` has the division of who holds what, and the rule
that a deviation appearing in three repos means the shared reference is wrong
rather than the repos being exceptions.

A new repo is not set up until three things are true, and each needs verifying
rather than assuming the config file was enough:

1. The gate command passes.
2. The commit hook actually rejects a malformed message —
   `echo 'bogus: no such type' | bunx commitlint`.
3. `release:dry` classifies the history the way you expect.

A pipeline is not set up until CI has actually failed once on purpose. Push a
deliberate lint error or a coverage drop on a throwaway branch and confirm the
job goes red — a workflow nobody has seen fail is a workflow nobody knows is
wired up.

## Part 2 — Write the project profile

`.claude/sdlc.md` is short, factual, and has no prose. It is read by other
skills, so the headings are a contract — keep them exactly as below, and leave
a field as `none` rather than deleting its line.

Start from `references/profile-template.md` in this skill and fill it in from
what the repo actually does. **Verify every command before writing it down.**
A profile claiming `pnpm check` for a Bun repo is worse than no profile: the
skills that read it will trust it.

```bash
# the commands, from the real task definitions — not from memory
mise tasks 2>/dev/null || jq -r '.scripts' package.json

# the board's real coordinates and its real column names
# (via the project-board skill — never hardcode option ids)

# whether the commit hook is actually installed in this clone
git config core.hooksPath
```

Three fields decide how the delivery skills behave, so get them right:

- **`Commit authority`** — `ask-per-item` (the default: `feature-work` asks at
  the start of a work item whether it may commit on your behalf), or
  `read-only` (Claude never writes to git in this repo, and the answer to the
  question is permanently no). Either way, pushing, PRs, tags and releases stay
  banned; see `feature-work`.
- **`Visual surface`** — the command that renders this project so a human can
  look at it, or `none`. `none` means `visual-review` doesn't apply and
  shouldn't be invoked. A repo with a UI and `none` here is a bug in the
  profile.
- **`Decision log`** — path and ID format. Skills cite decision IDs; if the
  path is wrong they will cite into a file that doesn't exist.

Once written, say the profile exists and name the three fields above
explicitly, so a wrong default gets caught now rather than mid-build.

## Bringing an existing repo onto this

Write the profile first, describing the repo **as it is today** — including the
parts that don't match the stack. A profile is a description, not an
aspiration, and the skills that read it need it accurate rather than aspirational.

Then hand over to `repo-review`, which owns the assessment: it compares the repo
against the stack, produces a findings list, and turns it into cards. Don't do
that assessment here, and don't fix what it finds as part of a setup pass — a
tooling migration riding along inside an unrelated change is how the
two-formatter mess happened. Come back only to re-write the profile once a card
lands and the repo's real commands change.

## What this is not

It doesn't review how a repo is set up (`repo-review`), doesn't record the
reasoning behind a choice (`decision-log`), and doesn't choose a design system
(`design-system`). It never changes a repo's tooling as a side effect of
writing a profile — the profile describes, cards change.
