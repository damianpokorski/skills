# skills

Shared software-development-lifecycle skills, as a Claude Code plugin
marketplace. One copy of each practice, installed into the projects that need
it, instead of a copy per repo that diverges the moment one improves.

## The plugins

| Plugin | Skills | Install it when |
| --- | --- | --- |
| **sdlc-core** | `project-setup`, `decision-log`, `repo-review`, `card-contract` | Always. It's the baseline, and the others read the profile it writes |
| **sdlc-delivery** | `feature-definition`, `feature-work`, `batch-work`, `prep-commit` | The project has a backlog and ships changes. Requires sdlc-core |
| **sdlc-board** | `project-board` | The backlog is a GitHub Projects board |
| **sdlc-design** | `design-system`, `visual-review` | The project draws something |

## Install

```sh
/plugin marketplace add damianpokorski/skills
/plugin install sdlc-core@damianpokorski
/plugin install sdlc-delivery@damianpokorski
/plugin install sdlc-board@damianpokorski
/plugin install sdlc-design@damianpokorski     # only if it has a visual surface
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
    "sdlc-core@damianpokorski": true,
    "sdlc-delivery@damianpokorski": true,
    "sdlc-board@damianpokorski": true
  }
}
```

While developing locally, point the marketplace at the directory instead:

```sh
/plugin marketplace add /home/d/projects/skills
```

## The project profile

These skills are deliberately repo-agnostic. Everything project-specific — the
gate command, the board's coordinates, the decision log's path, whether Claude
may commit — lives in **`.claude/sdlc.md`** in each repo.

`project-setup` writes it, from the template in
`sdlc-core/skills/project-setup/references/profile-template.md`. The headings
are a contract; other skills read them.

Three fields change behaviour, so state them explicitly whenever you write or
change a profile:

- **`Commit authority`** — `ask-per-item` (the default) or `read-only`.
  `feature-work` asks at the start of each work item; on a yes it may `git add`
  and `git commit` for that item only. **Pushing, PRs, tags and releases are
  never permitted.**
- **`Visual surface`** — the render command, or `none`. `none` means
  `visual-review` doesn't apply.
- **`Decision log`** — path and ID format, so cited IDs resolve.

## Shared reference data

Seven files at `sdlc-core/references/`. They sit at the plugin root rather than
inside a skill because more than one skill reads each. They hold reference data,
the tables and lists you consult, rather than procedures you follow — which is
why they aren't skills.

| File | Holds | Read by |
| --- | --- | --- |
| `stack.md` | The preferred stack, the four slots decided per project (visual direction, component system, formatting, migration regime), the five lessons paid for the hard way, and how to tell a deliberate difference from an inherited one | `project-setup`, `repo-review`, `design-system` |
| `repo-structure.md` | Three recommended shapes, the root files every shape carries, and what deliberately stays out of a repo | `project-setup`, `repo-review` |
| `style.md` | Biome settings to set explicitly, plus the judgment-call conventions no linter checks | `project-setup`, `repo-review`, `prep-commit` |
| `targets.md` | Viewport tiers and their thresholds, custom device targets, and the WCAG 2.2 AA baseline with its concrete numbers | `project-setup`, `repo-review`, `visual-review` |
| `ci-cd.md` | Pipeline shape, the 80% coverage gate, Dependabot config, a PR template, and when Semgrep or Checkov apply | `project-setup`, `repo-review` |
| `documentation.md` | Who each document is for, the keep-in-sync triggers, the docs-site layout, and the data-model document with its Mermaid conventions | `project-setup`, `repo-review`, `feature-work` |
| `verification.md` | How to pick a check's method: grep verifies tokens, reading verifies language, and the file set searched must match the claim | `card-contract`, `repo-review`, `feature-work`, `batch-work`, `prep-commit` |

**You may deviate from any of it. Record every deviation.** Each repo's
CLAUDE.md carries a `### Where this repo deviates` list — exhaustive by
construction, one line each with a decision-log ID. That list is authoritative,
the decision log holds the reasoning, and `.claude/sdlc.md` holds the
operational fields. The profile deliberately carries no second copy of the list.
Write all of it in one change: the window between a repo changing and its record
catching up is exactly when the two diverge.

**A deviation several repos carry is no longer an exception — it is the
practice, and the reference is wrong.** Fix it upward and delete the local
notes, rather than recording one more copy.

These files carry the lessons, not the examples. Where a rule exists because
something went wrong, they say what goes wrong and leave out the repo it
happened in. Provenance is interesting once and in the way thereafter.

Per-repo facts live in that repo — its `.claude/sdlc.md` for the operational
ones, its CLAUDE.md deviation list for where it differs, and its decision log
for why.

`prep-commit` lives in another plugin, so it names `style.md` rather than
linking to it, and falls back to the repo's own CLAUDE.md where `sdlc-core`
isn't installed.

## How they fit together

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
```

`decision-log` sits beside all of it: `feature-definition` checks against it,
`feature-work` cites it, `repo-review` verifies it still describes reality.

## What stays in a repo

A skill belongs to its project, not here, when it depends on that project's own
assets — a bundled script, a manifest of project-specific judgment calls, a
path to a design file. Everything else that looks project-specific is usually a
profile field in disguise.

## Changing a skill

A skill improves because a real piece of work exposed a gap in it. When that
happens, change it **here** — not in the local copy, which is how divergent
copies of one skill come about in the first place. If a project
genuinely needs different behaviour, that's a profile field or a decision-log
entry, not a fork.
