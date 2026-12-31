# SDLC profile

## Identity

- **Name:** skills
- **Scale:** solo
- **Repo:** github.com/damianpokorski/skills, public
- **Shape:** Claude Code plugin marketplace: one plugin, a Bun TS tool, hooks, skills, templates

## Commands

- **Check (full):** `mise run check`
- **Check (fast):** `scripts/check-repo.sh && bun test ./sdlc/cli --isolate`
- **Gate covers:** every markdown file, every manifest, the hook scripts, the tool and its templates
- **Mutating look-alikes:** none
- **Types:** none (Bun runs the TypeScript directly; tests are the type check)
- **Lint:** `mise run lint:md && mise run spell && mise run lint:sh`
- **Unit tests:** `bun test ./sdlc/cli ./sdlc/scripts --isolate`
- **E2E:** none
- **Visual regression:** none
- **Run it:** `claude --plugin-dir ./sdlc`
- **Release dry run:** none
- **Install:** `bun install --frozen-lockfile`

## Version control

- **Commit authority:** ask-per-item
- **Never, regardless:** push, PR, merge, tag, release, branch delete, any remote-touching `gh` command
- **Attribution in commit messages:** none
- **Hooks:** `.githooks/` via core.hooksPath
- **Hooks installed in THIS clone:** yes (`.githooks/`: pre-commit runs the gate, commit-msg runs commitlint)
- **Format on write:** none (no Biome here; the plugin hook does nothing without a biome.json)
- **Hook install:** `mise run hooks:setup`
- **Commitlint config:** `commitlint.config.js`, @commitlint/config-conventional, no scope enum
- **Release automation:** none; the plugin version is bumped by hand and CI checks it was
- **Commit scopes in use:** cli, hooks, templates, skills, readme, ci, or a skill name

## CI/CD

- **CI workflow(s):** ci.yml, pages.yml
- **Coverage gate:** waived; the tool's tests are shape tests and the gate is `mise run check`
- **Coverage reporting:** none
- **Dependabot:** none
- **Auto-merge:** none
- **Security scanning:** none; nothing here handles untrusted input or deploys infrastructure
- **PR template:** none
- **CI observed failing:** no
- **Deploys on:** none; consumers pull the plugin from the repository

## Data

- **Store:** none
- **Migration regime:** n/a
- **Backfill on boot:** no
- **Hand-editable:** no
- **Schema self-test:** the templates are linted by their own lints in `sdlc/cli/sdlc.test.ts`

## Documentation

- **README audience:** consumers (someone installing the plugin)
- **CONTRIBUTING:** none; CLAUDE.md holds the rules and `mise run check` is the whole setup
- **Docs site:** docs/site/, GitHub Pages via .github/workflows/pages.yml (source: GitHub Actions)
- **Reference pages that mirror code:** README.md "The tool, the hooks and the templates"; `sdlc help`
- **Data model doc:** none
- **Diagrams:** none

## Decision log

- **Path:** docs/decisions.md
- **ID format:** D-N
- **Amendments:** in place, keeping the ID
- **Also settled in:** none

## Board

- **Owner:** damianpokorski, user
- **Project number:** none
- **Card type:** draft issues
- **Columns (Status):** none
- **In-progress column:** no
- **Fields in use:** none
- **Ready columns:** none
- **Parked columns:** none
- **Title prefixes:** none
- **Create/retitle path:** none

## Visual surface

- **Render command:** none
- **Review size:** n/a
- **Themes to check:** n/a
- **Visual direction:** none
- **Component system:** n/a
- **Tokens:** none

## Targets

- **Tiers:** n/a
- **Reference viewports:** n/a
- **Partial parity:** none
- **Custom device:** none

## Accessibility

- **Level:** n/a; nothing here renders. D-7 is the open gap about the backlog, not this
- **Target size:** n/a
- **Font scaling cap:** none
- **Enforced by:** not enforced; nothing to enforce on
- **Reduce-motion respected:** n/a

## Known deliberate gaps

see docs/decisions.md (D-6, D-7)
