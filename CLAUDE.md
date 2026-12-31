# CLAUDE.md

This repository *is* the SDLC practice: a Claude Code plugin marketplace of
shared skills, plus the tool, hooks and templates the skills lean on. It has a
correctness bar on prose, because every skill file is instructions another
session will follow, and that bar is a command: `mise run check`.

See [`README.md`](README.md) for the plugin layout and how to install them.

## SDLC

@.claude/sdlc.md

This repository follows its own practice, and the line above keeps its profile
in context. What is specific to this repository is below.

### Where this repo deviates

- **Coverage gate waived** — shape tests over fixtures; `mise run check` is the
  gate. D-8
- **Plugin version bumped by hand** — the manifest is what Claude Code reads;
  CI checks the bump. D-9
- **No Dependabot, PR template or CONTRIBUTING** — one maintainer, dev-only
  dependencies. D-10
- **No board yet** — remaining work lives in the review reports outside the
  repo. D-7

## Layout

```
.claude-plugin/marketplace.json    lists the one plugin
sdlc/.claude-plugin/plugin.json
sdlc/references/                   data two or more skills consult: tables, lists, thresholds
sdlc/templates/                    the shapes skills fill in: card, decision
entry, findings, profile
sdlc/skills/<name>/SKILL.md        the procedure; points at a template or a tool
rather than restating it
sdlc/skills/<name>/references/     the reasoning behind that one skill, loaded on demand
sdlc/bin/sdlc                      the tool: lints, doctor, board, gate, commit checks, clean verify
sdlc/cli/                          its source and tests
sdlc/hooks/hooks.json              the git guard and format-on-write hooks every consumer gets
sdlc/scripts/                      the hook scripts and their tests
sdlc/agents/                       the verifier subagent
sdlc/evals/                        claude plugin eval cases
scripts/                           this repository's own checks
docs/decisions.md                  this repository's own decision log
docs/site/                         the interactive overview, published by pages.yml
```

Five kinds of content, and each has one home:

- **A prohibition** is a hook (`sdlc/hooks/`). "Never push" is enforced by
  `git-guard.sh`; a skill says so in one clause and does not argue it.
- **A check** is a tool subcommand (`sdlc/cli/`). A skill says "run
  `sdlc card lint --ready`" and judges what the tool cannot.
- **A shape** is a template (`sdlc/templates/`). A skill says which one to
  fill and does not embed it. The lints read their rules from the templates, so
  the two cannot disagree.
- **Data** is a reference file (`sdlc/references/`): a table, a list, a set
  of thresholds, consulted rather than followed.
- **Judgment** is the skill body: what to ask, what to weigh, when to stop.

The plugin directory name, its `plugin.json` `name`, and its entry in
`marketplace.json` must agree. A skill's directory name and its frontmatter
`name` must also agree. `scripts/check-repo.sh` checks both.

## Writing a skill

**The description is the trigger.** It decides whether the skill loads at all,
so it names the situations in the vocabulary work is actually asked for, not a
summary of the body. Target under 400 characters; every description is loaded into every
session, and the listing has a budget.

**Keep the specific; cut the story about the specific.** These skills are
valuable because they carry what was learned the expensive way: the id that
looks right and isn't, the flag that must stay on, the type that returns no
release. The specific is the part an agent would act on differently, usually
under fifteen words and never recoverable by reasoning. The story is how it was
found, which project it happened in, and what it cost. Keep the first; the
second is provenance, read once and skipped thereafter.

Three tests when editing, in order:

- **Delete it and re-read the rule.** If the rule still tells an agent exactly
  what to do, the passage was provenance. `check-repo.sh` greps for the usual
  tells.
- **Keep the example only where the rule is unusable without it.** A
  counter-intuitive flag, a non-obvious API shape, an arithmetic case the general
  statement would be misread as forbidding. State these as rules with the value
  in them, not as events that happened.
- **Grep the specific before writing it twice.** A specific restated in a second
  file is two copies to keep true. Put it where the decision is made and link
  from everywhere else.

**One exception, because it is provenance and load-bearing anyway.** The
`verified` / `per schema` marks say where a claim came from, and they decide
whether an agent fires a destructive mutation on trust. Where a reader needs to
know how firm a rule is, the provenance stays.

**State what was verified.** Say so where a claim was actually exercised against
a real system. Say the opposite where it comes from a tool definition and nobody
has confirmed it.

**Project specifics go in the profile, not the skill.** A command, a column
name, a path, a project number: if it differs per repo, it belongs in that
repo's `.claude/sdlc.md`.

**A procedure a tool can run is not written as prose.** Before adding a check to
a skill, ask whether `sdlc` could run it. If yes, add the subcommand and have the
skill call it. The reasoning is in `sdlc/references/style.md`, "Prefer a
lint rule to an instruction", and this repository applies it to itself.

**A shape a skill fills goes in `templates/`.** The skill names the template and
says what each section must hold in one clause. The card template, the decision
entry, the findings list and the closing report are the four most skills share.

**A repo deviates through `.claude/sdlc.json`, never by editing the plugin**
(D-4): rule disables with a decision ID, label aliases, template overrides,
a legacy flag for an old decision log. `sdlc/templates/sdlc.json` is the
example. Where a consumer needs something none of those can express, that is
a change here.

**Verified live, 2026-12-30, Claude Code 2.1.278 with `--plugin-dir`:** the
plugin's `bin/` is on the Bash tool's PATH, `hooks/hooks.json` loads, the git
guard denies a push with its reason, and `claude plugin eval` accepts the
case format under `sdlc/evals`. The `SessionStart` hook adds `bin/` to PATH as
well, for a harness where the first is not true.

**End with "What this is not."** Every skill here has one, and it is load-bearing:
it is how the skills stay separable rather than each growing into the others.

**No counts, no census, no project names.** A shared file states the lesson, not
the sample it came from. "Three of four repos leave this unset" is provenance
wearing a number and goes stale the moment a repo changes. Write what goes
wrong and why. `check-repo.sh` greps for the pattern and allowlists the
normative phrasings; read every hit it reports.

**Write to ISO 24495-1:2023.** Plain language is a correctness property here.
The specifics are Part 3 of `sdlc/references/style.md`. Two of them are
measured: em-dashes per 100 words (fail above 1.5) and the share of sentences
over 30 words (warn above 25%).

**No emoji.** Not in a skill, not in a commit message.

## Cross-references

Skills reference each other by bare name, `feature-work`, `decision-log`, not
by path.

**Reference files are linked** with a relative path,
`../../references/<file>.md` from a skill, `<file>.md` from another reference.
A bare `` `references/<file>.md` `` resolves to a directory that does not
exist, and `check-repo.sh` rejects it.

**Templates and the tool are cited by name.** `templates/card.md`,
`sdlc card lint`. `check-repo.sh` checks that a cited template exists.

A project that does not need a skill switches it off in `.claude/sdlc.md`, with
`Visual surface: none`, rather than by not installing anything.

**Say what the target does, in the citing sentence.** "The closing pass in
`card-contract`" tells a reader what they are being sent to; "see
`card-contract`" makes them go and find out. One clause, then the pointer.

## Changing a skill

Change it **here**, never in a project's local copy.

The bar is `mise run check`, and CI runs the same thing. It covers:

- `scripts/check-repo.sh`: manifests parse and agree; every skill has
  frontmatter, a matching name and a "What this is not"; every link, bare-name
  skill reference, `references/` spelling and cross-plugin citation resolves;
  the README's "Read by" column matches who actually cites each file; no
  census, no provenance tells, no emoji; em-dash density and sentence length.
- `markdownlint-cli2` and `cspell` (en-GB, project words in `cspell.json`).
- `shellcheck` on the scripts, `actionlint` on the workflows, and `bun test` on
  the hook scripts and the tool.
- `claude plugin validate --strict` on the marketplace and the plugin, where
  the `claude` CLI is present (CI installs it; `lint:sh` likewise skips where
  shellcheck is absent and CI runs it).

Bump the plugin's `version` when its files change. CI fails a PR that changes
files under `sdlc/` without bumping it. A change to a template or a lint rule
is a change to every consumer and gets a minor bump; a change a consumer must
act on, such as a renamed profile field, gets a major one.

## Version control

**Read git history, never write to it**, unless commit authority was
established for the current work item, per `feature-work`'s Step 0. The
`sdlc` git guard denies pushes, tags, releases, PRs, history rewrites and
blanket staging in every repo that has the plugin enabled, including this one.

No attribution in commit messages: no `Co-Authored-By`, no "Generated with",
nothing equivalent.

Commits follow Conventional Commits, enforced by commitlint in
`.githooks/commit-msg`, and `.githooks/pre-commit` runs `mise run check` so a
gate failure stops the commit rather than CI. Install both in this clone with
`mise run hooks:setup`.
The scope is the area touched: `feat(cli):`, `fix(hooks):`, `docs(readme):`,
or a skill name.

## Backlog

Not yet on a board. When one is set up, it follows the same rules as every other
project: a private GitHub Projects board of draft cards, no `TODO.md`, no
markdown checklist anywhere in this repo.
