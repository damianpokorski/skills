---
name: project-setup
description: Scaffolds a new repository onto the preferred stack, and writes or rewrites the `.claude/sdlc.md` project profile that every other SDLC skill reads. Use when starting a project from nothing, when asked what stack or tooling to choose, when a profile is missing or has gone stale, or when another SDLC skill reports it cannot find one. This skill writes files; it does not assess a repo that already exists — `repo-review` does that and hands back findings.
---

# Project setup

Two jobs. The first is the stack, which is mostly already decided — so this
skill records what was chosen and why, rather than evaluating it afresh each
time. The second is `.claude/sdlc.md`, the per-repo profile that lets the shared
delivery skills work on a repo without hardcoding its commands.

**The profile is the load-bearing part.** `feature-work`, `prep-commit`,
`visual-review` and `card-contract` all read it. Without it they fall
back to guessing commands, and a guessed `pnpm check` in a Bun repo is the
exact failure this profile exists to prevent.

## Part 1 — The stack

The stack itself is in [`references/stack.md`](../../references/stack.md): the
table of settled choices, the five lessons paid for the hard way, and how to
tell a deliberate difference from an inherited one. Read it before answering any
"what should we use for X" question, and before writing a profile's Commands
section.

`repo-review` reads the same file. Neither skill owns it, which is deliberate:
the stack is reference data, not a procedure, and both a greenfield setup and a
drift check need it.

You may deviate from it. Record each deviation as a decision-log entry
(`decision-log`) with its reason, written when the choice is made — not
discovered later by someone reading `package.json`.

### Structure, style, pipeline, docs and targets

Five more references, same arrangement — shared with `repo-review`, neither
skill's property:

- [`references/repo-structure.md`](../../references/repo-structure.md) — three
  recommended shapes (single app, monorepo server+web, monorepo platform app),
  the root files every shape carries, and what deliberately stays out of a repo.
  **Pick the shape first.** It is the choice most expensive to reverse and the
  one most often assumed rather than decided, so it goes in the decision log
  with its reason.
- [`references/style.md`](../../references/style.md) — three parts: the Biome
  settings to set explicitly, the judgment-call conventions no linter checks,
  and how the prose itself should read. Don't copy a `biome.json` from whichever
  repo is nearest without checking which choice you've picked up. Two rules
  there apply to every project and are worth stating when you set one up:
  - **Prefer a lint rule to an instruction.** Anything a static analyser can
    check should be checked by one. A rule reports a file and a line, cannot be
    forgotten, and costs no context. A written convention is spent on every turn
    that loads it, and a long enough list stops being read. So say in one clause
    why a convention could not be a rule. If you cannot, it probably could be.
  - **Write to ISO 24495-1:2023.** Plain language for every reader-facing
    artefact — skills, CLAUDE.md, card bodies, decision entries, commit
    messages, PR bodies, and the replies an agent gives. Depart from it only for
    a term of art, an exact value, or a distinction that collapses when
    simplified.
- [`references/ci-cd.md`](../../references/ci-cd.md) — formatting enforcement in
  three layers, the pipeline shape, the 80% coverage gate, the Dependabot config,
  the PR template to copy, and when Semgrep or Checkov are worth adding.
  **Scaffold the workflows, the Dependabot config, the PR template and the
  format-on-write hook as part of setup** — all four are far cheaper to add
  before there is history than after.

  **Add the format-on-write `PostToolUse` hook.** It is the layer most often
  missing. Copy it verbatim from that reference into the **committed**
  `.claude/settings.json`. Two things go wrong without it: formatting churn
  reaches the diff at commit time and mixes with the real change, and the
  pre-commit hook then rewrites files after that diff was read, so the reviewed
  bytes and the committed bytes differ.
- [`references/documentation.md`](../../references/documentation.md) — who each
  document is for, and the rule that **`README.md` is not for developers**:
  consumers want what it is and how to run the released artifact, so
  cloning and building punches out to `CONTRIBUTING.md`. Also when a
  `docs/data-model.md` is warranted and what goes in it.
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

**Populate the deviation list while you write the profile.** Every field where
this repo differs from a shared default goes on the list as one line with a
decision-log ID. Typical entries: a formatter setting, a dropped target tier,
`read-only` commit authority, a missing board column.

The list must be exhaustive. Its whole value rests on one sentence being true:
*anything not listed follows the shared default.* An indicative list is worse
than none, because it licenses the reader to assume unlisted differences are
fine too.

Write all three in the same change — the list, the decision-log entries behind
it, and the profile fields. Not as a follow-up card: the gap between the repo
changing and the record catching up is exactly when the two sources of truth
diverge. `repo-structure.md` has the division of who holds what, and the rule
that a deviation several repos share means the shared reference is wrong,
rather than those repos each being an exception.

### Verify the setup

A new repo is not set up until three things are true, each one verified rather
than assumed from the config file:

1. The gate command passes.
2. The commit hook actually rejects a malformed message —
   `echo 'bogus: no such type' | bunx commitlint`.
3. `release:dry` classifies the history the way you expect — **including a
   breaking change.** Put a `feat!:` commit through it and confirm it reports a
   major. Under semantic-release's default preset it reports nothing at all, so
   this step is what catches an unpinned `preset`. See `prep-commit`.

A pipeline is not set up until CI has failed once on purpose — but **the agent
does not push**, here or anywhere, so this step belongs to the owner. Hand over
the two commands and ask them to run it:

```bash
git switch -c ci-smoke-test && echo 'let x=1' >> <a linted file> \
  && git commit -am 'test: deliberate lint failure' && git push -u origin ci-smoke-test
```

Then confirm the job went red, and record the outcome in the profile as
`CI observed failing: yes | no`. A workflow nobody has seen fail is a workflow
nobody knows is wired up — and a profile claiming a pipeline nobody has watched
is the same problem one level up.

## Part 2 — Write the project profile

`.claude/sdlc.md` is short, factual, and has no prose. Other skills read it, so
the headings are a contract: keep them exactly as below, and leave a field as
`none` rather than deleting its line.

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

- **`Commit authority`** — either `ask-per-item` or `read-only`.
  With `ask-per-item`, the default, `feature-work` asks at the start of each
  work item whether it may commit for you. With `read-only`, the answer is
  permanently no and it does not ask. Pushing, PRs, tags and releases stay
  banned under both. See `feature-work`.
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
parts that don't match the stack. A profile is a description, not an aspiration:
the skills that read it need it accurate.

Then hand over to `repo-review`, which owns the assessment: it compares the repo
against the stack, produces a findings list, and turns it into cards. Don't do
that assessment here, and don't fix what it finds as part of a setup pass — a
tooling migration riding along inside an unrelated change is how a repo ends up
running two formatters at once. Come back only to re-write the profile once a
card lands and the repo's real commands change.

## What this is not

It doesn't review how a repo is set up (`repo-review`), doesn't record the
reasoning behind a choice (`decision-log`), and doesn't choose a design system
(`design-system`). It never changes a repo's tooling as a side effect of
writing a profile — the profile describes, cards change.
