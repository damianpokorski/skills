# SDLC profile

Read by the shared SDLC skills. Headings are a contract: keep them, and write
`none` rather than deleting a line. Run every command here and watch it work
before writing it down.

**No deviations section belongs here.** Where this repo differs from a shared
default, the fields below carry the operational fact and CLAUDE.md's deviation
list is the authoritative record. A parallel list in this file is a second
source of truth — see [`authority.md`](../references/authority.md).

## Identity

- **Name:** <repo name>
- **Scale:** solo | small-team
- **Repo:** <github.com/owner/name>, public | private
- **Shape:** <one line: "Bun workspaces monorepo, SvelteKit SPA + Elysia API, YAML store">

## Commands

- **Check (full):** <the whole gate, run at close; e.g. `mise run check`>
- **Check (fast):** <types + lint + changed tests, run as you go; e.g. `bun run check-types && biome ci . && bun test ./src --isolate --changed=HEAD`; or `same` where the suite is quick enough not to need a split>
- **Gate covers:** <which workspaces/areas it actually checks; name anything it does NOT>
- **Mutating look-alikes:** <any command whose name resembles the gate but WRITES, e.g. `bun run check` = `biome check --write .`; or none>
- **Types:** <`bun run check-types`>
- **Lint:** <`bun run lint`>
- **Unit tests:** <`bun run test`>
- **E2E:** <`bun run test:e2e`, or none>
- **Visual regression:** <`bun run test:e2e:visual`, or none>
- **Run it:** <`mise run start` / `bun run dev`>
- **Release dry run:** <`bun run release:dry`, or none>
- **Install:** <`bun install --frozen-lockfile`; optional, guessed from the lockfile when absent; used by sdlc clean-verify>

## Version control

- **Commit authority:** ask-per-item | read-only
- **Never, regardless:** push, PR, merge, tag, release, branch delete, any
  remote-touching `gh` command
- **Attribution in commit messages:** none
- **Hooks:** <`.vite-hooks/` via `vp config`, or `.githooks/` via core.hooksPath, or none>
- **Hooks installed in THIS clone:** <yes | no; check `git config core.hooksPath`; committed is not installed>
- **Format on write:** <sdlc plugin hook (the default once the plugin is enabled) | PostToolUse hook in .claude/settings.json | none>
- **Hook install:** <`bun run hooks:setup`>
- **Commitlint config:** <`commitlint.config.js`, @commitlint/config-conventional, no scope enum>
- **Release automation:** <semantic-release via .releaserc.json, or none>
- **Commit scopes in use:** <comma-separated, or "no enum; omit rather than invent">

## CI/CD

- **CI workflow(s):** <the files that actually exist in .github/workflows/>
- **Coverage gate:** <80% per-file floor via the runner's coverageThreshold | 80% aggregate computed from lcov | waived; see the deviation list>
- **Coverage reporting:** <command, or none>
- **Dependabot:** <ecosystems covered, or none>
- **Auto-merge:** <minor/patch via <workflow>, or none>
- **Security scanning:** <semgrep | checkov | both | none; and why none, if the project has nothing to scan>
- **PR template:** <the path, or none>
- **CI observed failing:** <yes | no; has anyone watched the pipeline go red on purpose? see project-setup>
- **Deploys on:** <the trigger, e.g. "merge to main via <workflow>"; or none. The agent never fires one>

## Data

- **Store:** <what and where: one YAML file, SQLite per device, etc.>
- **Migration regime:** <schema defaults only | defaults + one-time transforms | versioned migrations | append-only event log>
- **Backfill on boot:** <yes, top-level fields only | yes, all fields | no>
- **Hand-editable:** <yes; comments and ordering must survive a write | no>
- **Schema self-test:** <the template or fixture the schema is validated against at boot, or none>

## Documentation

- **README audience:** <consumers | developers; consumers is the default; developers is a deviation>
- **CONTRIBUTING:** <yes | none; if none, where do build steps live?>
- **Docs site:** <path + published URL, or none>
- **Reference pages that mirror code:** <paths, so a change knows what to update; or none>
- **Data model doc:** <docs/data-model.md | none; storage is trivial>
- **Diagrams:** <mermaid in markdown | none>

## Decision log

- **Path:** <docs/decisions.md>
- **ID format:** <D-N>
- **Amendments:** <in place, keeping the ID | append-only log section>
- **Also settled in:** <CLAUDE.md section name, e.g. "Known, deliberate gaps", or none>

## Board

- **Owner:** <github-owner>, user | org
- **Project number:** <N; or `none`, where this project has no board; see card-contract>
- **Provider:** <github-projects (the default when a number is set) | none | custom:<path to a module>; optional>
- **Card type:** draft issues
- **Columns (Status):** <Backlog, Backlog - Features, Backlog - Improvements, In progress, Done>
- **In-progress column:** <yes | no; if no, in-flight work is a session todo list>
- **Fields in use:** <Status; plus any a person maintains: Priority, Size. The agent sets Status only>
- **Ready columns:** <which Status values mean a card may be picked up>
- **Parked columns:** <which mean deferred or not-yet-scoped; read by feature-definition, feature-work and batch-work>
- **Title prefixes:** <[Feature], [Bug], [Docs], ...>
- **Create/retitle path:** <`sdlc board` (the default) | a project script, named>

## Visual surface

- **Render command:** <the command that produces something a human can look at, or none>
- **Review size:** <the size it is reviewed at; true device pixel size, or the viewports captured; n/a if none>
- **Themes to check:** <light and dark palette names, or n/a>
- **Visual direction:** <shared system | adopted from <project> | hand-rolled tokens | component library | none>
- **Component system:** <tokens only | tokens and components | n/a>
- **Tokens:** <path to the token files, or none>

## Targets

- **Tiers:** <compact, phone, tabletPortrait, tabletLandscape, desktop — list only the supported ones; declare compact for anything reachable in a browser (1.4.10); or "single breakpoint at <N>px"; or n/a>
- **Reference viewports:** <e.g. 390x844 phone, 1440x900 desktop; what the suite actually captures>
- **Partial parity:** <any tier with an initial pass rather than full parity, and what is excluded; or none>
- **Custom device:** <exact drawable pixel dimensions and grid, plus any font constraint; or none>

## Accessibility

- **Level:** <AA | AA plus named AAA criteria | n/a; nothing for the bar to apply to, cite its ID>   (AA is the floor)
- **Target size:** <24px AA minimum | 44px/48dp platform guidance; prefer the platform number on mobile>
- **Font scaling cap:** <none — reflows to any scale (the default) | <N>x — a deviation, cite its ID>
- **Enforced by:** <contrast tests over tokens, axe in the e2e suite, both, or "not enforced; asserted only">
- **Reduce-motion respected:** <yes | no>

## Known deliberate gaps

<Either a path+section where they live, or "see CLAUDE.md". Not restated here.>
