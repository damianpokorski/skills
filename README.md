# skills

Shared software-development-lifecycle skills, as a Claude Code plugin
marketplace. One copy of each practice, installed into the projects that need
it, instead of a copy per repo that diverges the moment one improves.

## What this is for, and where it stops

**These skills help an engineer draft a solution and hand it back. They are not
a software factory.** The engineer brings the intent, makes the decisions these
skills surface, and owns everything past the last local commit.

| Inside the suite | Belongs to the engineer |
| --- | --- |
| Turning a loose idea into a scoped card, with the questions asked out loud | Deciding what is worth building, and in what order |
| Grounding each question in what the code actually does | Answering them |
| Building a ready card, with the gate, the tests and the checks | Reviewing the diff |
| Drafting the commit and saying which type cuts a release | Running `git push`, opening the PR, merging, releasing, deploying |
| Consuming a design decision as a scoping input | Making the design decision |
| Recording what was built, found and settled | Judging whether it was worth building |

Three consequences follow, and every skill here is written against them:

- **The chain stops at a local commit, by design.** Pushing, PRs, tags, releases
  and deploys are never the agent's, in any mode, under any authority. That is
  not a missing feature — it is what keeps a human review between the work and
  anything irreversible.
- **A card reaching `Done` means drafted, checked and handed back**, not shipped.
  CI has not run yet, because CI runs on the push the engineer makes.
- **Prioritisation, design direction and release judgment are inputs, not
  outputs.** Where a skill needs one it asks; it does not invent one and it does
  not record a value nobody decided.

## The plugin

One plugin, `sdlc`, with twelve skills: one thing to install, version and
link.

| Area | Skills | Holds |
| --- | --- | --- |
| **Core** | `project-setup`, `decision-log`, `repo-review`, `card-contract` | The stack, the profile every other skill reads, the card contract, the shared reference data |
| **Delivery** | `feature-definition`, `feature-work`, `batch-work`, `prototype`, `prep-commit` | Idea to drafted commit: scoping, building, batching, prototyping, and preparing what gets handed back |
| **Board** | `project-board` | The board mechanics the other skills call |
| **Design** | `design-system`, `visual-review` | Working inside a design system, and the render-and-look pass |

**A project that does not need a skill turns it off in the profile.**
`Visual surface: none` is what tells `visual-review` it does not apply.

## Install

```sh
/plugin marketplace add damianpokorski/skills
/plugin install sdlc@damianpokorski
```

Or per project, in `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "damianpokorski": {
      "source": { "source": "github", "repo": "damianpokorski/skills" }
    }
  },
  "enabledPlugins": {
    "sdlc@damianpokorski": true
  }
}
```

While developing locally, point the marketplace at the directory instead, or
start a session with `claude --plugin-dir /home/d/projects/skills/sdlc`:

```sh
/plugin marketplace add /home/d/projects/skills
```

## Bringing an existing profile up to date

When the profile template gains a field or renames one, in each repo, once:

1. Run `sdlc profile migrate`, which renames old labels and adds any field the
   template gained since the profile was written, with a `<fill in>`
   placeholder; fill those, then `sdlc profile lint`.
2. Run `sdlc doctor`. Anything it reports is either a real gap or a deviation to
   record in `.claude/sdlc.json` with a decision ID (below).
3. Where the repo pins Biome its own way and runs its own format hook, set
   `Format on write: none` in the profile so the plugin's hook stands down.

The SDLC block in CLAUDE.md imports the profile (`@.claude/sdlc.md`);
`sdlc/templates/sdlc-block.md` is the current text. A long profile costs its
length in every turn, so trim one before importing it.

## Deviating in a repo without touching the plugin

`.claude/sdlc.json`, documented by `sdlc/templates/sdlc.json`:

- **`disable`**: a rule code with a reason that carries a decision ID. The rule
  becomes a note that names the reason; a disable with no ID is itself a
  finding and does not take effect.
- **`aliases`**: a label this repo uses for a template field, per heading.
- **`templates`**: a directory of template overrides (default
  `.claude/sdlc/templates`). The lints derive their schema from whichever copy
  wins, including the vocabularies in `a | b | c` placeholders, so a repo that
  adds a `Visual` class or uses ADR statuses changes its own lint. The five
  profile labels the skills read by name cannot be dropped (D-5). An override
  is a deviation and gets a decision entry.
- **`legacy.decisions`**: a decision log written before the template; field
  findings become notes. A log with no `Status` lines is detected as legacy
  anyway.

A `Provider: custom:<path>` line in the profile's Board section loads a module
from the repo as the board provider (`BoardProvider` in `sdlc/cli/lib/board.ts`;
the constructor receives the parsed profile). It runs with the same trust as a
mise task or a hook, as does the gate command itself.

## Prerequisites

The tool runs on Bun, which the stack pins through mise; a repo off the stack
pins Bun itself. Inside a Claude Code session the plugin puts `sdlc` on PATH.
Outside a session, for a consumer's CI, clone this repository at a tag and run
`bun <clone>/sdlc/bin/sdlc <command>` from the consumer's root.

## The project profile

These skills are deliberately repo-agnostic. Everything project-specific — the
gate command, the board's coordinates, the decision log's path, whether Claude
may commit — lives in **`.claude/sdlc.md`** in each repo.

`project-setup` writes it, from the template in `sdlc/templates/profile.md`.
The headings and field labels are a contract; other skills read them, and
`sdlc profile lint` checks a profile against the template.

Three fields change behaviour, so state them explicitly whenever you write or
change a profile:

- **`Commit authority`** — `ask-per-item` (the default) or `read-only`.
  `feature-work` asks at the start of each work item; on a yes it may `git add`
  and `git commit` for that item only. **Pushing, PRs, tags and releases are
  never permitted.**
- **`Visual surface`** — the render command, or `none`. `none` means
  `visual-review` doesn't apply.
- **`Decision log`** — path and ID format, so cited IDs resolve.

## The tool, the hooks and the templates

The skills carry judgment. Everything mechanical lives in the plugin beside
them, so a rule is enforced once rather than remembered in every skill:

- **`sdlc`**, at `sdlc/bin/sdlc` and on PATH while the plugin is enabled
  (it runs on Bun, which `mise` provides on the stack).
  `sdlc profile lint` checks `.claude/sdlc.md` against the template.
  `sdlc card lint <file> --ready` applies the card contract and the definition of
  ready. `sdlc decisions lint` checks the decision log's entries and that every
  ID cited in CLAUDE.md resolves. `sdlc gate` runs the profile's gate once per
  tree state and reports the recorded result when nothing has changed.
- **Two hooks**, in `sdlc/hooks/hooks.json`. A `PreToolUse` git guard
  denies pushes, tags, releases, PRs, repo issues, history rewrites and blanket
  staging under every commit authority. A `PostToolUse` hook formats each
  written file with the project's Biome, so formatting never reaches the diff.
- **The rules**, every code the tool can report, generated from its source:
  `sdlc/references/tool-rules.md`.
- **Templates**, in `sdlc/templates/`: the profile, the card (plus spike and
  trivial variants), the decision entry, the findings list, the closing report,
  the prototype's scratch entry and the SDLC block for CLAUDE.md. The lints read
  their rules from the templates, so a template change is a lint change.

## Shared reference data

Eight files at `sdlc/references/`. They sit at the plugin root rather than
inside a skill because more than one skill reads each. They hold reference data,
the tables and lists you consult, rather than procedures you follow — which is
why they aren't skills.

| File | Holds | Read by |
| --- | --- | --- |
| `stack.md` | The preferred stack, the four slots decided per project (visual direction, component system, formatting, migration regime), the five lessons to check rather than assume, and how to tell a deliberate difference from an inherited one | `project-setup`, `repo-review`, `design-system` |
| `authority.md` | Who holds what: CLAUDE.md's deviation list is authoritative, the decision log holds the reasoning, the profile holds the operational fact. Plus the SDLC block to paste into CLAUDE.md | `project-setup`, `repo-review`, `decision-log` |
| `repo-structure.md` | Three recommended shapes, the root files every shape carries, and what deliberately stays out of a repo | `project-setup`, `repo-review`, `prototype` |
| `style.md` | Biome settings to set explicitly, plus the judgment-call conventions no linter checks | `project-setup`, `prep-commit` |
| `targets.md` | Viewport tiers and their thresholds, custom device targets, and the WCAG 2.2 AA baseline with its concrete numbers | `project-setup`, `repo-review`, `feature-definition`, `card-contract`, `visual-review` |
| `ci-cd.md` | Pipeline shape, the 80% coverage gate, Dependabot config, a PR template, and when Semgrep or Checkov apply | `project-setup` |
| `documentation.md` | Who each document is for, the keep-in-sync triggers, the docs-site layout, and the data-model document with its Mermaid conventions | `project-setup`, `repo-review`, `card-contract`, `feature-work` |
| `verification.md` | How to pick a check's method: grep for enumerable things, reading for language, running for behaviour — and the file set searched must match the claim. A check that cannot fail has verified nothing | `card-contract`, `repo-review`, `feature-work`, `batch-work`, `prep-commit`, `feature-definition` |

**You may deviate from any of it. Record every deviation.** Each repo's
CLAUDE.md carries an exhaustive `### Where this repo deviates` list, one line
each with a decision-log ID. `authority.md` § "Deviations: who holds what"
is canonical: it has the three-way division, the rule that all of it is written
in one change, and what to do with a deviation that turns out not to be local.

These files carry the lessons, not the examples. Where a rule exists because
something went wrong, they say what goes wrong and leave out the repo it
happened in. Provenance is interesting once and in the way thereafter.

The repo's own CLAUDE.md wins on conflict with any of it, which is precedence
rather than a fallback.

## How they fit together

The interactive version of this section is the overview page in
`docs/site/`, published on GitHub Pages: click a stage to see where the
engineer decides, where the board is written, which gates run, which templates
and references it uses, and what it produces. `showcase.html` beside it is the
same journey as a neon flow map over the four shared stores, with a guided
tour of seventeen stops.

```
project-setup ──► .claude/sdlc.md ──► read by every skill below
     │
repo-review ──► findings ──┐
visual-review ──► findings ─┼──► feature-definition ──► a card on the board
                            │           │                      │
design-system ──────────────┘           │ (project-board does the mechanics)
                                        ▼
                                  feature-work ──► prep-commit
                                        ▲
                                  batch-work (many cards, decisions front-run)
                                        │
                                  card-contract gates both ends

prototype ──► .scratch/ ──► discard | promote to a card | park
   (no card, nothing committed — answers "I'd have to see it")

sdlc profile lint · card lint · decisions lint · gate   run by the skills above
git guard hook · format-on-write hook                    run by the harness
```

`decision-log` sits beside all of it: `feature-definition` checks against it,
`feature-work` cites it, `repo-review` verifies it still describes reality.

## What stays in a repo

A skill belongs to its project, not here, when it depends on that project's own
assets — a bundled script, a manifest of project-specific judgment calls, a
path to a design file. Everything else that looks project-specific is usually a
profile field in disguise.

## Changing a skill

Change it **here**, never in the local copy. If a project genuinely needs
different behaviour, that's a profile field or a decision-log entry, not a fork.
