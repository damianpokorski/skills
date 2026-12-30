# The tool's rules

Generated from `sdlc/cli` by `scripts/gen-rule-docs.ts`; do not edit by hand.
Each code can be disabled in a repo's `.claude/sdlc.json` with a decision ID.
"varies" means the level depends on `--ready`, `--strict`, a legacy log, or
which field is affected.

## profile lint

| Code | Level | Message |
| --- | --- | --- |
| `P000` | info | profile template overridden by this repo; checking against it |
| `P001` | error | heading "## …" is missing; the headings are the contract other skills read |
| `P002` | warn | heading "## …" is not in the template; a skill will not read it |
| `P003` | error | field "…" is missing under "## …"; write `none` rather than deleting the line (`sdlc profile migrate` adds it) |
| `P004` | warn | field "…" under "## …" is not in the template; no skill reads it |
| `P005` | warn | "…" is an older label; read as "…". Run `sdlc profile migrate` to rename it |
| `P006` | info | "Check (fast)" is absent; the gate is treated as one command (same as full) |
| `P007` | error | placeholder … was never filled in |
| `P009` | error | accessibility level "A" is not available: AA is the floor |
| `P010` | error | "Project number" must be a number or `none`, got "…" |
| `P011` | error | Commit authority is ask-per-item but .claude/settings.json denies git commit; the question can never be answered yes |
| `P012` | info | .claude/settings.json denies git add, so prep-commit's "staged" disposition is unavailable here |
| `P013` | warn | .claude/settings.json does not parse |
| `P014` | error | decision log "…" does not exist; cited IDs will resolve to nothing |
| `P015` | warn | Render command is none but … exist; a repo with a UI and no render command is a profile bug |
| `P016` | error | "…" runs mise task "…" which mise does not list |
| `P017` | error | "…" under "## …" is read by the skills and cannot be dropped, even by a template override |

## card lint

| Code | Level | Message |
| --- | --- | --- |
| `C000` | info | card template overridden by this repo; checking against it |
| `C001` | error | front matter field **…:** is missing (write `none` or "nothing" rather than omitting it) |
| `C003` | error | Visual must be one of: … (from the card template); got "…" |
| `C004` | error | Data must name a migration class (…, from the card template); got "…" |
| `C005` | error | acceptance criterion is not in the form `- **ACn:** <criterion>`: "…" |
| `C006` | error | AC… contains a placeholder phrase: "…" |
| `C007` | error | Open questions is not empty; a card with an open question is not ready (make it a spike, or park it) |
| `C008` | error | Data is … but no acceptance criterion names the migration; the migration is a deliverable |
| `C009` | warn | Visual is "…" but no acceptance criterion states a measurable property (a contrast ratio, a target size with its gap, a focus indicator with its numbers) |
| `C010` | error | a [Trivial] card has acceptance criteria; drop the prefix or the criteria |
| `C011` | warn | title is … characters; the board column is unreadable past about 90 |
| `C012` | error | "## …" is missing or empty; … |
| `C013` | error | decision … does not resolve in the decision log |
| `C014` | warn | AC… reads as a task, not an observable outcome: "…" |
| `C015` | warn | Options considered line should start with Decided:, Rejected: or Risk: |
| `C016` | warn | front matter field **…:** is not in the card template |

## decisions lint

| Code | Level | Message |
| --- | --- | --- |
| `L000` | info | decision template overridden by this repo; checking against it |
| `L001` | error | no entries found; an entry is a heading of the form `… D-<n> … <rule>` |
| `L002` | error | … is defined twice (also at line …); IDs are never reused |
| `L003` | warn | IDs jump from … to …; a gap usually means an entry was deleted rather than marked superseded |
| `L004` | varies | … uses a level-… heading; the template uses level … |
| `L005` | varies | … separates ID and title with "…"; the template uses "…" |
| `L006` | varies | … has no **…:** line |
| `L007` | error | … is superseded by … which does not exist |
| `L008` | error | … is cited but has no entry in the log |
| `L010` | warn | … is a deviation but is not on the deviation list in … |
| `L011` | warn | … reads as an idea ("should" in the title, nothing lost); a decision has an alternative that lost |
| `L012` | info | … carries VERIFY: … |

## doctor

| Code | Level | Message |
| --- | --- | --- |
| `D001` | error | no .claude/sdlc.md; run project-setup. Every other check assumes the profile |
| `D002` | error | .claude/settings.json enables the old four plugins; the practice is one plugin now: "sdlc@damianpokorski": true |
| `D003` | error | script "…" invokes …; Biome is the only linter and formatter on the stack |
| `D004` | error | no biome.json; the stack formats and lints with Biome |
| `D005` | warn | CI runs `biome ci` without --error-on-warnings and no rule group is raised to "error"; a warning-only lint is a green build that enforces nothing |
| `D006` | warn | …/ is committed but core.hooksPath is unset in this clone; the hooks protect nobody here |
| `D007` | warn | no commitlint config; Conventional Commits are a convention here rather than an enforced one |
| `D008` | error | … does not pin "preset": "conventionalcommits"; under the default preset a feat!: commit cuts no release at all |
| `D009` | error | .scratch/ is tracked; it is the ticket directory the practice bans unless ignored |
| `D010` | error | … is a backlog in a file; the backlog is a board |
| `D011` | warn | CHANGELOG.md is committed; release notes live on the Releases page |
| `D012` | warn | CLAUDE.md names … but no such file exists in the repo |
| `D013` | warn | no .github/dependabot.yml |
| `D014` | warn | no pull request template |
| `D015` | info | coverage gate waived per the profile; the deviation list should carry it |
| `D016` | error | no CLAUDE.md |
| `D017` | warn | README's first screen contains clone-and-install steps; those are CONTRIBUTING's content and the README is for consumers |
| `D018` | warn | no CONTRIBUTING.md; developers have nowhere to find clone, install and hook steps |
| `D019` | info | … contains emoji; outside a design-specified UI glyph the style guide has none. Check it against the design, or remove it |
| `D020` | warn | … depends on …@…; internal packages use workspace:* |
| `D021` | error | .claude/skills/… duplicates the shared skill of the same name; delete the local copy |
| `D022` | warn | .claude/settings.json's format hook runs `biome check --write`, which applies lint fixes as a side effect of a write; use `biome format --write` and leave lint fixes to the pre-commit and CI layers |

## commit-check and commit-plan

| Code | Level | Message |
| --- | --- | --- |
| `M000` | info | type …${c.scope ? |
| `M001` | error | header does not parse as <type>(<scope>)?: <subject>: "…" |
| `M002` | warn | subject starts with a capital letter; config-conventional rejects sentence case (commitlint has the final say) |
| `M003` | warn | subject contains "!", which interactive zsh history-expands even inside double quotes; reword it |
| `M004` | error | header is … characters; the limit is 100 |
| `M005` | error | "!" marks a breaking change, but this repo's release config is on the angular default, under which `…!:` cuts no release at all. Use the BREAKING CHANGE: footer, or pin "preset": "conventionalcommits" |
| `M006` | error | attribution in the message; the practice carries none |
| `M007` | error | commitlint rejects it:\n… |
| `M008` | error | commit … stages "…"; name explicit paths |
| `M009` | warn | the index holds a staged selection; `git reset` destroys it as a distinct state and a partial `git add -p` has no reflog. Record it first: git diff --cached > /tmp/index.patch |

## repo configuration (.claude/sdlc.json)

| Code | Level | Message |
| --- | --- | --- |
| `X001` | error | rule … is disabled without a decision ID in the reason ("…"); the disable is ignored until the deviation is recorded |
