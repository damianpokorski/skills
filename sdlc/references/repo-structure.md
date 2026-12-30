# Recommended repository structure

Reference data; consulted, not followed. README.md says which skills read it.

**Three shapes, not one.** Picking the wrong one costs more than any detail
inside it, so pick deliberately and record which you picked.

Both mistakes are common. A monorepo imposed on a single-binary project is
overhead with nothing to show for it. A flat layout on a project with both a
server and a web app forces them to share one `package.json` and fight over
dependencies.

## Shape A — Single app

One deployable, no workspaces. Tests colocated beside the modules they cover.

```
src/                     flat; <name>.ts beside <name>.test.ts
  index.ts
schema/                  JSON Schema for the config, if there is one
docs/
  decisions.md           the decision log
  development.md         module layout, how to add a thing, testing approach
  design/                reference material, not tokens
tools/                   project-owned scripts (a hardware probe, a renderer)
mise.toml                tool pins and every task
package.json             dependencies only — tasks live in mise.toml
```

Right when there is one thing to ship. You can tell the shape is working when
`package.json` holds only dependencies and every task lives in `mise.toml` —
one task runner, not two.

## Shape B — Monorepo, server + web

The default for a self-hosted app, and the shape most worth copying.

```
apps/
  server/                the API. Controller → Service → Repository per feature
    src/controllers/
    src/services/
    src/db/              repositories
    src/store/           the data file owner, if persistence lives here
    src/errors.ts        HttpError base + subclasses + the error plugin
    src/router.ts        mounts every controller
  web/                   static SPA
    src/routes/
    src/components/
    src/lib/             domain logic, wire types, shared state
    src/styles/tokens/   design tokens — every colour, size, radius, duration
    e2e/                 Playwright specs
  docs/                  Astro Starlight; see the rules below
  bootstrap/             optional: ensures the data dir exists on startup
packages/
  config/                shared TypeScript config
  env/                   env-var validation
  store/                 the data layer, when shared between runtimes
.articles/               docs content, symlinked into apps/docs
scripts/                 repo-agnostic shell helpers
```

Three rules that are not obvious:

- **Name the docs site's scripts `docs:dev` / `docs:build` / `docs:preview`,
  never `dev` / `build`.** A recursive `run -r build`, and the Dockerfile's own
  `build`, must not pick the docs site up. Don't rename them. The `deps` stage
  still copies its `package.json`, because a frozen-lockfile install needs every
  workspace manifest. The site itself never ships in the image.
- **Docs content lives in the repo-root `.articles/`** as plain `.md`, symlinked
  into the docs app. Numbered folders sort sections on disk; numeric prefixes are
  stripped from URLs.
- **The Dockerfile does not auto-discover workspaces.** Adding a workspace or a
  `packages/*` with runtime deps means adding its `COPY` lines by hand — one in
  the deps stage for `package.json`, one in the runtime stage for its
  `node_modules` and source.

## Shape C — Monorepo, platform app

A framework that owns the app shell, with pure packages beside it.

```
apps/
  mobile/                the only workspace allowed to import the framework
    app/                 routes
    src/ui/              primitives — the only place styling may live
    src/features/        screens, composed from primitives
    src/db/              platform adapters
packages/
  domain/                events, decoders, commands. Pure TS
  db/                    migrations, runner, interface, conformance suite
  net/                   the only code allowed to make requests
  tokens/                semantic design tokens + contrast tests
tooling/                 custom lint rules
docker/                  self-hosted web image
```

The structural rule is the whole value: **only the app workspace may import the
framework; every package must run in plain Node.** That is what keeps the domain
testable without a simulator, and it is worth enforcing with a lint rule rather
than a convention.

## Root files, every shape

```
.claude/sdlc.md          the project profile — see project-setup
.claude/settings.json    permissions, git-write deny list, format-on-write hook
.claude/skills/          only genuinely project-local skills
CLAUDE.md                conventions, layering, deliberate gaps. Wins on conflict
CONTRIBUTING.md          for developers: clone, mise install, build, test, scripts table
README.md                for consumers: what it is, how to run the released artifact, config
docs/decisions.md        the decision log
docs/data-model.md       entities, payloads, write paths — where storage is non-trivial
biome.json               the only linter/formatter config
commitlint.config.js     @commitlint/config-conventional
mise.toml                tool version pins, the single source of truth
.gitignore               includes .scratch/ — see the prototype skill
.releaserc.json          semantic-release — pin "preset": "conventionalcommits"
Dockerfile               multi-stage base → deps → builder → runtime
.github/workflows/       ci.yml, release.yml — actions pinned to commit SHAs
```

**Each document has exactly one audience and must not duplicate another.**
Duplicated content drifts apart and then contradicts itself. CLAUDE.md is the
copy cited as authority, so it is the one that must not go stale.

The audience table, what each document never holds, and the rule that **README
is not for developers** are in
[`documentation.md`](documentation.md). `repo-review` checks a repo
against it.

The SDLC block, the deviation list and the three-way division between CLAUDE.md,
the decision log and the profile are in [`authority.md`](authority.md).

## What does not go in the repo

- **`TODO.md`, or a markdown checklist under any other name.** The backlog is a
  board. See `stack.md`.
- **A `.tickets/` directory, phase folders, or a progress log.** In-flight steps
  are a session todo list; the permanent record is the card body plus the commit
  history.
- **Generated native directories**, where a prebuild step produces them.
- **A committed `CHANGELOG.md`.** Release notes live on the Releases page.
- **Build artifacts, release binaries, generated preview images.** `prep-commit`
  flags these.

**One carve-out, and the condition is what makes it one.** A gitignored
`.scratch/` directory holding prototype write-ups is session state, not a
backlog — nothing tracked, nothing surfaced, nothing that outlives a clean
checkout. See the `prototype` skill. **Tracked, it becomes exactly the ticket
directory banned above**, so the `.gitignore` entry is the whole distinction and
`repo-review` checks it.

## Choosing, and deviating

Pick the shape at setup and **write it into the decision log** — which shape and
why. It is the choice most expensive to reverse later, and the one most likely
to be assumed rather than decided.

Deviating from a detail inside a shape is routine and needs no ceremony.
Deviating from the shape itself, or adding one of the things listed above as not
belonging, is a decision-log entry. `repo-review` will otherwise read it as drift
and keep raising it.
