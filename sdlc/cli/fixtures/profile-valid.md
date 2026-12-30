# SDLC profile

## Identity

- **Name:** fixture
- **Scale:** solo
- **Repo:** github.com/example/fixture, private
- **Shape:** Single app, Bun, YAML store

## Commands

- **Check (full):** `mise run check`
- **Check (fast):** `bun run check-types && biome ci .`
- **Gate covers:** everything under src/
- **Mutating look-alikes:** none
- **Types:** `bun run check-types`
- **Lint:** `bun run lint`
- **Unit tests:** `bun test ./src --isolate`
- **E2E:** none
- **Visual regression:** none
- **Run it:** `bun run dev`
- **Release dry run:** `bun run release:dry`

## Version control

- **Commit authority:** read-only
- **Never, regardless:** push, PR, merge, tag, release, branch delete, any remote-touching `gh` command
- **Attribution in commit messages:** none
- **Hooks:** `.githooks/` via core.hooksPath
- **Hooks installed in THIS clone:** yes
- **Format on write:** sdlc plugin hook
- **Hook install:** `mise run hooks:setup`
- **Commitlint config:** `commitlint.config.js`, @commitlint/config-conventional, no scope enum
- **Release automation:** semantic-release via .releaserc.json
- **Commit scopes in use:** no enum — omit rather than invent

## CI/CD

- **CI workflow(s):** ci.yml, release.yml
- **Coverage gate:** 80% per-file floor via the runner's coverageThreshold
- **Coverage reporting:** `bun test --coverage`
- **Dependabot:** github-actions, bun
- **Auto-merge:** minor/patch via dependabot-automerge.yml
- **Security scanning:** none — no untrusted input, no IaC
- **PR template:** yes
- **CI observed failing:** yes
- **Deploys on:** none

## Data

- **Store:** one YAML file at data/config.yaml
- **Migration regime:** defaults + one-time transforms
- **Backfill on boot:** yes, top-level fields only
- **Hand-editable:** yes — comments and ordering must survive a write
- **Schema self-test:** data/config.example.yaml

## Documentation

- **README audience:** consumers
- **CONTRIBUTING:** yes
- **Docs site:** none
- **Reference pages that mirror code:** README.md configuration section
- **Data model doc:** none — storage is trivial
- **Diagrams:** none

## Decision log

- **Path:** docs/decisions.md
- **ID format:** D-N
- **Amendments:** in place, keeping the ID
- **Also settled in:** none

## Board

- **Owner:** example, user
- **Project number:** 3
- **Card type:** draft issues
- **Columns (Status):** Backlog, In progress, Done
- **In-progress column:** yes
- **Fields in use:** Status
- **Ready columns:** Backlog
- **Parked columns:** none
- **Title prefixes:** [Feature], [Bug], [Docs], [Trivial]
- **Create/retitle path:** `sdlc board`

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

- **Level:** n/a — a CLI with nothing for the bar to apply to, D-2
- **Target size:** n/a
- **Font scaling cap:** none
- **Enforced by:** not enforced — asserted only
- **Reduce-motion respected:** n/a

## Known deliberate gaps

see CLAUDE.md
