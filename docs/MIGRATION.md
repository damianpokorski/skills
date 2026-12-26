# Migration plan

How the four existing projects adopt these plugins. Nothing in this document has
been applied — it is the plan to read before anything in those repos changes.

Written against the repos as they stood on 2026-12-26.

## Summary

| Repo | Skills today | Delete | Keep | Plugins to install |
| --- | --- | --- | --- | --- |
| **el-perro** | 4 | `feature-definition`, `feature-work`, `prepare-commit`, `key-review` | — | core, delivery, board, design |
| **flip** | 4 | `plan-feature`, `build-feature`, `prep-commit`, `manage-backlog` | — | core, delivery, board, design |
| **metrics** | 4 | `epic-definition`, `epic-work`, `design-audit` | `wireframe-journeys` | core, delivery, board, design |
| **revolveroo-draft** | 2 | `prep-commit`, `project-board` | — | core, delivery, board, design |

13 of 14 skills go. `wireframe-journeys` stays: it carries a bundled
`build_layout.py` and a `journeys.json` manifest of project-specific judgment
calls, and is bound to one FigCraft document path.

## Blocker — read this first

**Commit authority cannot be switched on without changing policy in seven
files.** The `ask-per-item` default in these plugins contradicts what all four
repos currently say and enforce:

| Where | What it says now |
| --- | --- |
| `el-perro/.claude/settings.json` | **denies** `Bash(git add *)` and `Bash(git commit *)` |
| `flip/.claude/settings.json` | denies `Bash(git commit *)` |
| `revolveroo-draft/.claude/settings.json` | denies `Bash(git commit *)` |
| `el-perro/CLAUDE.md` | "you never write to it — no exceptions, even if asked in the moment" (D-13) |
| `flip/CLAUDE.md` | "no exceptions, and this stands even if a future request explicitly asks for it" |
| `revolveroo-draft/CLAUDE.md` | same, plus "enforced at the permission level too … the prose rule and the settings file should stay in sync" |
| `metrics/CLAUDE.md` | "no exceptions, even if explicitly asked in the moment"; `git add`/staging explicitly off limits |

So adopting `ask-per-item` is a **decision-log amendment in each repo**, not a
settings tweak — el-perro's is literally D-13. Until that amendment is agreed
and the prose and deny lists are updated together, write
`Commit authority: read-only` in every profile. The skills work fine that way;
`feature-work` Step 0 simply reports the answer is no, and `prep-commit` hands
over the pasteable command exactly as today.

My recommendation: **start all four at `read-only`.** Move one repo — el-perro
is the natural candidate, since it's yours alone and has the richest commit
discipline already — to `ask-per-item` for a few work items, then decide. The
change is cheap to make and awkward to unwind once four repos' decision logs
have been amended.

Whichever way it goes, if a deny entry is relaxed, the matching CLAUDE.md
sentence must change in the same commit. Those two drifting apart means one of
them is lying to the next reader, and revolveroo's own CLAUDE.md already names
that risk.

## Also needs deciding — metrics has no board

`metrics` is the odd one out and the only repo where this is more than a
copy-and-delete job. It tracks work in **`.tickets/`** — 45+ phase folders, a
`TEMPLATE.md`, an append-only `PROGRESS.md` — while the other three use a
private GitHub Projects board and have explicitly deleted their in-repo
checklists.

These plugins assume a board. `feature-work` says in as many words that there
is no progress log to append to, which is the direct opposite of `epic-work`.

Three ways forward, and this is the owner's call:

1. **Migrate `.tickets/` onto a board**, as the other three repos did with
   their `TODO.md`. Faithful to the shared practice, and `project-board`'s bulk
   migration pattern is written for exactly this. But 45 phases of history is a
   lot of provenance to carry across, and `PROGRESS.md`'s append-only log has no
   board equivalent — it would become card bodies, losing the single
   chronological read.
2. **Keep `.tickets/` and leave `epic-definition`/`epic-work` in place.**
   metrics installs `sdlc-core` and `sdlc-design` only. Honest, and costs
   nothing — but it is the status quo and the duplication with
   `feature-definition`/`feature-work` stays.
3. **Keep `.tickets/` and make the profile describe it**, adding a
   `Tracker: tickets` mode the delivery skills branch on. Most work, and it
   reintroduces into the shared skills the exact per-project variation they were
   built to remove.

I'd take (1) if the phase structure has stopped earning its keep, and (2) if it
hasn't. Don't take (3).

Until that's settled, metrics gets `sdlc-core` and `sdlc-design` only, and keeps
its existing delivery skills.

## Per repo

### el-perro

Richest commit discipline of the four — `prepare-commit`'s index-reconciliation
and first-commit sections are the most valuable prose in any of these skills,
and both are now in the shared `prep-commit`. Check that merge before deleting.

Delete:
```
.claude/skills/feature-definition/   → feature-definition
.claude/skills/feature-work/         → feature-work
.claude/skills/prepare-commit/       → prep-commit
.claude/skills/key-review/           → visual-review
```

`key-review`'s whole procedure survives in `visual-review`; what was
project-specific (96px, `mise run preview`, the two Catppuccin palettes) becomes
profile fields. **Its defects table is worth keeping** — it's the most
persuasive argument in the skill. It's folded into `visual-review`'s "Why this
exists", generalised; if you'd rather keep the Stream Deck specifics verbatim,
they belong in the profile's visual section as a note.

`CLAUDE.md` keeps its board section (the prefix table and the
MCP-vs-`mise run board` split are real project facts) but can lose the GraphQL
explanation, now in `project-board`.

Draft profile:

```markdown
# SDLC profile

## Identity
- **Name:** el-perro
- **Scale:** solo
- **Repo:** github.com/damianpokorski/el-perro, public
- **Shape:** Bun + TypeScript Stream Deck XL daemon for Hyprland; mise task runner

## Commands
- **Check (the gate):** `mise run check`
- **Types:** included in `mise run check`
- **Lint:** included in `mise run check`
- **Unit tests:** included in `mise run check`
- **E2E:** none
- **Visual regression:** none
- **Run it:** `mise run start`
- **Release dry run:** none

## Version control
- **Commit authority:** read-only
- **Attribution in commit messages:** none
- **Hooks:** `.githooks/`, commit-msg runs commitlint
- **Hook install:** see CONTRIBUTING.md
- **Commitlint config:** `commitlint.config.js`, @commitlint/config-conventional
- **Release automation:** semantic-release via `.releaserc.json` (D-20)
- **Commit scopes in use:** deck, hypr, audio, media, icons, settings, render,
  widgets, screen, stats, metrics, proc, theme, launcher, singleton, config,
  schema, docs, ci, deps, skills

## Decision log
- **Path:** docs/decisions.md
- **ID format:** D-N
- **Amendments:** in place, keeping the ID

## Board
- **Owner:** damianpokorski, user
- **Project number:** 3
- **Card type:** draft issues
- **Columns (Status):** Backlog, Backlog - Features, Backlog - Improvements, In progress, Done
- **In-progress column:** yes
- **Fields in use:** Status, Priority, Size
- **Title prefixes:** [Feature], [Quality of life], [SDLC], [Bug], [Pain point], [Docs], [Ops]
- **Create/retitle path:** `mise run board -- add` / `-- body` (needs GITHUB_TOKEN)

## Visual surface
- **Render command:** `mise run preview -- --all --out <path>`
- **Review size:** 96px, true key size, scale 1.0
- **Themes to check:** catppuccin-mocha and catppuccin-latte
- **Visual direction:** hand-rolled tokens
- **Component system:** tokens only
- **Tokens:** none — `docs/design/ui-reference.figcraft` is a reference, not tokens

## Targets
- **Tiers:** n/a — not a web or mobile surface
- **Reference viewports:** n/a
- **Partial parity:** none
- **Custom device:** 96x96px per key, Stream Deck XL grid; non-ASCII text must be
  verified present in the pinned fonts or drawn as a path (D-4)

## Accessibility
- **Level:** AA
- **Target size:** n/a — physical keys
- **Font scaling cap:** n/a
- **Enforced by:** not enforced — asserted only; no contrast tests over the palettes
- **Reduce-motion respected:** n/a

## Known deliberate gaps
See docs/decisions.md.
```

### flip

Delete:
```
.claude/skills/plan-feature/     → feature-definition
.claude/skills/build-feature/    → feature-work
.claude/skills/prep-commit/      → prep-commit
.claude/skills/manage-backlog/   → project-board
```

`manage-backlog` was already mostly generic; its FLIP coordinates and the
project node id become profile fields. Note it hardcodes
`PVT_kwHOAYkB3M4BxGfI` with a caveat to re-read it — the shared skill drops the
id entirely and tells you to read it, which is the better rule.

flip has the strongest design-token discipline of the four (Oswald/Fira Code
split, blue-means-state, the deliberately non-4px scale). Those three rules are
already generalised into `design-system`'s "Working within one"; the specifics
stay in flip's own CLAUDE.md, which is the right place.

Profile notes: gate is `bun run check-types && bun run lint && bun run test`;
`vp run --filter <ws>` for per-workspace; visual surface is
`bun run test:e2e:visual` with committed Linux baselines; design tokens at
`apps/web/src/styles/tokens/*.css`; board is project **#2**, no `In progress`
column — in-flight work is a session todo list, which `feature-work` handles.

### metrics

Delete, once the tracker question above is settled:
```
.claude/skills/epic-definition/  → feature-definition   (only if migrating to a board)
.claude/skills/epic-work/        → feature-work         (only if migrating to a board)
.claude/skills/design-audit/     → visual-review        (safe to delete now)
```

Keep `wireframe-journeys` exactly as it is.

`design-audit` is safe to delete regardless of the tracker decision —
`visual-review` covers it in full, including the stale-baseline false negative
and the two dropped Phase 23 leads. Its two call sites become `visual-review`'s
audit and verify modes unchanged. The one thing to carry into the profile is
that its render command is `pnpm test:e2e:web` (real container, both colour
modes, axe included) and the reference is the design bundle under
`docs/design/personal-metrics-tracker-app/project/`.

metrics is also the only repo whose gate is `pnpm`, not `bun` — exactly the
case the profile exists for. Its decision log is `docs/decision-record.md` with
an amendment log and a §12 out-of-scope section, which `decision-log` handles.

### revolveroo-draft

The cleanest migration — both skills are superseded outright.

```
.claude/skills/prep-commit/      → prep-commit
.claude/skills/project-board/    → project-board
```

`project-board` was written repo-agnostic and verified-marked, and is the
backbone of the shared version; the merge added `manage-backlog`'s bulk-work
recipe, the "No Status" lane note, and the draft-body-is-not-a-field point.
Its own quoting rules — `$'...'`, the apostrophe trap, the 90-character body
wrap — are in the shared `prep-commit` verbatim, because they're the difference
between a message that commits and one the hook rejects.

Note both of its SKILL.md files have a **blank line after the opening `---`**,
which is malformed frontmatter. They appear to have worked anyway, but don't
reproduce it.

Board is project **#1**; columns include `In progress`; prefixes are `[Docs]`,
`[Operability]`, `[Backend]`, `[Frontend UX]`, `[Accessibility]`, `[Feature]`.

## Style divergences to resolve or record

`sdlc-core/references/style.md` recommends explicit Biome settings. Four repos,
four configs, and two unforced outliers — neither recorded in any decision log,
which is the actual finding. Measured 2026-12-26:

| Repo | indent | quotes | lineWidth |
| --- | --- | --- | --- |
| el-perro | space 2 | **single** | 100 |
| flip | **tab** | double | default |
| metrics | space (implicit 2) | default | default |
| revolveroo-draft | space 2 | double | default |

- **flip indents with tabs**, alone among the four. Its CLAUDE.md states it
  ("tabs for indentation, double quotes"), so the convention is written down —
  just not as a decision with a reason.
- **el-perro quotes with single**, alone among the four, and its CLAUDE.md
  doesn't mention it at all.
- **metrics and revolveroo leave most values implicit**, relying on Biome's
  defaults. A default that changes on a Biome upgrade reformats the whole repo
  in one commit and buries whatever real change rode along.

None of this is urgent and none of it is breaking anything. Reconciling costs a
single `style:` commit per repo plus a baseline reformat; recording costs a
decision-log entry. Either is fine — do one of them, because the current state
means the next repo copies whichever config it starts from.

Do this **after** the skills migration, not during. A repo-wide reformat landing
in the same window as a skills change makes both diffs unreadable.

## CI/CD findings

Measured 2026-12-26. Three things, in descending order of how much they matter.

### Phantom workflow filenames — `release.yml` AND `docs.yml`

**Counts corrected 2026-12-27 after migrating flip and revolveroo.** The
original note said flip named `release.yml` once and attributed a
`dependabot.yml` comment to revolveroo alone. Both were wrong, and a second
phantom filename was missed entirely:

| Repo | `release.yml` named in | `docs.yml` named in |
| --- | --- | --- |
| flip | `CLAUDE.md`, `mise.toml`, `.github/dependabot.yml` | `CLAUDE.md` |
| revolveroo-draft | `CLAUDE.md` (3x) | `CLAUDE.md`, **`CONTRIBUTING.md`** |

Neither file exists in either repo. Both repos' CLAUDE.md references are now
fixed; **flip's `mise.toml` and `dependabot.yml`, and revolveroo's
`CONTRIBUTING.md`, still carry the stale name** — outside the migration's step 5
and left for a follow-up.

Also corrected: revolveroo's `dependabot.yml` comment does **not** name a file.
It reads "The docker/* actions only run in the release/docker jobs" — it already
points at jobs. The stale claim was mine.

**Grep, don't count.** `grep -rn '[a-z-]*\.yml' CLAUDE.md CONTRIBUTING.md mise.toml .github/` against the real
`ls .github/workflows/` is the check; a remembered count is not.

### `release.yml` is documented but the release job lives in `ci.yml`

**Corrected 2026-12-26 — an earlier version of this document got this wrong.**
el-perro, flip and revolveroo-draft have only `ci.yml` and
`dependabot-auto-merge.yml`, so there is no `release.yml` file — but
**semantic-release is wired up and running** in all three, as a separate job
inside `ci.yml` gated on the check job passing (el-perro ~line 80, flip ~line
146, revolveroo ~line 171).

So the pipeline is not broken. What is wrong is only the documentation: flip's
CLAUDE.md names a `release.yml` once, revolveroo's three times, and revolveroo's
`dependabot.yml` carries a comment reasoning about "the docker/* actions only
run in release.yml". Three documents point at a filename that does not exist,
while the thing it describes works fine one job over.

That makes this a staleness finding of the ordinary kind — fix the references,
or split the job out into the `release.yml` the docs already assume. Either is
defensible; the second matches what every document already says.

`metrics` is the outlier in the other direction: it has a real `release.yml`,
plus `android-release.yml`, `ios-release.yml` and `docs-site.yml`.

### The coverage gate reverses a stated position

The shared reference now gates coverage at 80% per workspace. **flip and
revolveroo-draft explicitly state the opposite** — "No coverage thresholds are
enforced — reporting only", and "Don't over-invest: no coverage thresholds".
el-perro and metrics say nothing either way.

Both affected repos already emit `lcov`, so the machinery is there and only the
threshold is missing. Three options per repo: adopt the gate and delete the
contradicting sentences, waive it as a recorded deviation, or adopt it at a
lower number and raise it. Picking the second for a repo whose tests are thin
is honest; leaving CLAUDE.md contradicting the shared default is not.

### Format-on-write hook: 2 of 4 have it

flip and revolveroo-draft both carry the `PostToolUse` Biome hook in their
committed `.claude/settings.json`, and the shared reference now documents that
exact command. **el-perro has no `hooks` block at all, and metrics has no
`.claude/settings.json`** — both surface formatting churn at commit time as a
result.

Adding it is a two-minute copy from `references/ci-cd.md` into the committed
settings file. For el-perro it pairs with the finding that its git hooks are not
installed in the clone either, so that repo currently has **no formatting
enforcement at all before CI**.

### Dependabot is already the practice, not a new recommendation

Three of four repos run it, with a config better than a fresh draft would be —
grouped minor/patch separately from majors, `cooldown` to avoid bad publishes,
auto-merge wired for the safe group, and `ignore` entries carrying their reason.
**That config is what the shared reference now documents**, rather than
something invented for it.

- **metrics has no `dependabot.yml`** — the one gap.
- **No repo has a PR template.** `references/ci-cd.md` has one to copy, written
  around the fact that draft cards have no number, so `Fixes #N` is unavailable
  and the card is referenced by title.
- **Checkov**: none of the four deploys infrastructure as code, so it does not
  apply to any of them today. Not a finding.
- **Semgrep**: the strongest candidates are the two repos with a server handling
  LAN-client input and an embedded proxy. Worth one non-blocking run to see what
  it says before deciding.

## Documentation findings

Measured 2026-12-26, against `references/documentation.md`.

**The data-model precedent is metrics', and it is the model.** 640 lines at
`docs/data-model.md`: how-to-use, event-sourced core, per-domain sections, an
event catalog split into envelope and payloads, a write-path sequence trace, and
a cross-reference back to tickets. Eight Mermaid diagrams — five `erDiagram`,
two `classDiagram`, one `sequenceDiagram`. **The shared reference documents this
shape rather than inventing one**, including its best conventions: entities
trace to a decision ID or card, "if it looks like it invents scope that is a bug
in this doc", validation boundaries stated rather than duplicated as database
constraints, and projections distinguished from plain mutable tables so the two
write paths don't get mixed.

**flip and revolveroo-draft have no `docs/` directory at all.** Both are
monorepos with a server, a YAML store and an HTTP API — revolveroo's docs site
even has a `04-reference/data-file-schema.md` page — but neither has a decision
log or a data-model document in the repo. Their settled decisions live in
CLAUDE.md's topical sections instead. **Corrected 2026-12-27:** an earlier
version of this document said both kept them in a `Known, deliberate gaps`
section. That is true of **flip only** — revolveroo has no such section (and no
`docs/` directory at all), and neither does metrics or el-perro. Its settled
positions are real but scattered inline with no IDs to cite, which is why all
ten of its declared deviations correctly read *no entry yet*. `decision-log` has
been corrected to say grep before citing that section. Worth asking whether the data
shape has outgrown a reference page; a single YAML file genuinely may not need
a data-model doc, and saying so explicitly is better than leaving it ambiguous.

**The docs-site structure is already identical across flip and revolveroo** —
`01-getting-started`, `02-guides`, `03-concepts`, `04-reference` — which is why
the shared reference states exactly that layout. revolveroo's `04-reference/`
carries `data-file-schema.md`, `environment-variables.md`, `http-api.md` and
`security.md`; those four are the pages most at risk of rot and the reason the
sync rule exists.

**revolveroo already has the sync rule**, in its own words: "when a change
alters a documented setting, env var, or data-file field, update the matching
page in `.articles/04-reference/` in the same change." That is the rule now
generalised into `documentation.md` and enforced by `feature-work` and
definition-of-done item 7 — so the sentence can come out of CLAUDE.md once the
plugins are installed, as a redundancy finding.

**README audience needs checking per repo.** Not measured here — it needs
reading each one against the audience table rather than grepping. el-perro's
README is described in its own CLAUDE.md as "user-facing only — config
reference, not internals", which is the correct split already.

## Before step 2 — check whether `.claude/settings.local.json` is TRACKED

**revolveroo-draft tracks it.** `git ls-files .claude/` lists it, so the global
`~/.config/git/ignore` entry does not apply — a tracked file overrides gitignore.
Writing the local directory override there stages the machine-specific absolute
path `/home/d/projects/skills` into a **public** repo, where every clone would
get a marketplace override pointing at a path that does not exist on their
machine, silently shadowing the GitHub source.

el-perro and flip do not track it, so the override is invisible to git there.

**Check before writing the override, every repo:**

```bash
git ls-files .claude/ | grep settings.local.json && echo "TRACKED — fix first"
```

The fix is `git rm --cached .claude/settings.local.json` plus a `.gitignore`
entry — both git writes, so under `read-only` commit authority they are the
owner's to run, not the migration's.

## Order of work

Per repo, one at a time, verifying between steps:

1. **Write `.claude/sdlc.md`** from the drafts above, with `Commit authority:
   read-only`. Run every command in it and confirm it works.
2. **Add the marketplace and enable the plugins** in `.claude/settings.json`.
   Restart the session — plugins load at session start.
3. **Confirm the shared skills actually trigger** on a real request before
   deleting anything local. A local skill and a shared one with overlapping
   descriptions will compete; verify which wins.
4. **Delete the superseded local skills**, one repo's worth per commit, typed
   `chore(skills):`.
5. **Add the SDLC block to CLAUDE.md**, including its deviation list, and trim
   what has moved into a shared skill. Don't remove a rule just because a skill
   restates it — CLAUDE.md wins on conflict, and the skills say so. The
   starting deviation lists are below.
6. Only then, if agreed, open the commit-authority question as its own
   decision-log amendment per repo.

Do not do steps 1–5 for all four repos in one pass. The first repo through will
expose a gap in the shared skills, and fixing it once is cheaper than fixing it
in four places.

## Starting deviation lists

Every repo's CLAUDE.md gets a `### Where this repo deviates` list, exhaustive by
construction — *anything not listed follows the shared default*. From the
findings in this document, each repo starts with:

**All four**

- **Commit authority is `read-only`, not `ask-per-item`** — the shared default
  permits per-item commits; these repos don't. Needs a decision-log entry (or an
  amendment to the existing one) in each.

**el-perro**

- **`quoteStyle: single`** — recommendation is `double`. Not currently recorded
  anywhere, including CLAUDE.md.
- **Accessibility AA is asserted, not enforced** — no contrast tests over the
  two palettes. Legitimate for a fixed-palette device surface, but it is a
  deviation and should say so.
- **No E2E and no release dry-run** — intentional for a daemon; worth one line
  so the absence doesn't read as an omission.

**flip**

- **`indentStyle: tab`** — recommendation is `space`, width 2. Stated in
  CLAUDE.md as a convention, but not as a decision with a reason.
- **No `In progress` column** — deliberate at solo scale; in-flight work is a
  session todo list. The shared practice allows this, but the profile and the
  list should agree it is the case.

**metrics**

- **pnpm, not Bun** — forced by the framework. Forced, not chosen, so the entry
  says so.
- **Jest, not `bun:test`** — same cause.
- **`.tickets/` instead of a board** — the big one, and unresolved pending the
  decision above. Until it is settled this is the deviation that most needs
  writing down, because it contradicts a shared skill outright rather than a
  default.
- **Most Biome values left implicit** — a Biome upgrade reformats the repo.

**revolveroo-draft**

- **Most Biome values left implicit** — same as metrics.
- **Tailwind and Catppuccin CSS coexist with hand-rolled tokens** — already
  acknowledged as debt in its CLAUDE.md. That makes it a known deviation
  already; it just needs to be on the list with an ID.

Two of these recur across repos and so may not be deviations at all:
`Commit authority: read-only` is currently **four for four**, and implicit Biome
values are two of four. Under the rule in `repo-structure.md`, a deviation
carried by every repo means the shared default is wrong — so if all four stay
`read-only`, the honest fix is to change the shared default to `read-only` and
make `ask-per-item` the thing a repo opts into. Decide that before writing the
same entry four times.

## What to watch for

- **A shared skill that needed a profile field nobody wrote.** Expected on the
  first repo. The fix is a new field in the template, not a hardcoded value.
- **A description that stopped triggering.** The shared descriptions use a
  merged vocabulary; if a phrase that used to invoke a local skill now invokes
  nothing, that's a description fix here.
- **CLAUDE.md contradicting a shared skill.** CLAUDE.md wins — but a standing
  contradiction means one of them should change.
- **Something valuable lost in the merge.** The local skills carry specifics
  earned the hard way. If one is missing from the shared version, it goes in the
  shared version.
