# Recommended repository structure

Reference data. Read by `project-setup` when scaffolding, and by `repo-review`
when assessing whether a repo has drifted from its own stated shape.

**Three shapes, not one.** Picking the wrong one is more expensive than any
detail inside it, so pick deliberately and record which. A monorepo imposed on a
single-binary project is overhead with nothing to show for it; a flat layout on
a project with a server and a web app means they share a `package.json` and
fight over dependencies.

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
tools/                   project-owned scripts (a board wrapper, a probe)
mise.toml                tool pins and every task
package.json             dependencies only — tasks live in mise.toml
```

Right when there is one thing to ship. `package.json` holding only dependencies,
with every task in `mise.toml`, is the tell that this shape is working: one task
runner, not two.

## Shape B — Monorepo, server + web

The default for a self-hosted app. Two repos use this almost identically, which
is the point — a shape that has survived twice is worth copying.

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

Three rules that are not obvious and have each caused a real problem:

- **The docs site's scripts are named `docs:dev` / `docs:build` / `docs:preview`,
  never `dev` / `build`.** A recursive `run -r build` and the Dockerfile's own
  `build` must not pick the docs site up. Don't rename them. The `deps` stage
  still copies its `package.json`, because a frozen-lockfile install needs every
  workspace manifest — but the site never ships in the image.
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
.releaserc.json          semantic-release
Dockerfile               multi-stage base → deps → builder → runtime
.github/workflows/       ci.yml, release.yml — actions pinned to commit SHAs
```

**Each document has exactly one audience and must not duplicate another.**
README is for consumers, CONTRIBUTING is for developers, CLAUDE.md is for agents
and maintainers. Duplicated content drifts apart and then contradicts itself,
and CLAUDE.md is the one cited as authority — so it is the one that must not be
stale.

The full audience table, what each document never holds, and the rule that
**README is not for developers** are in
[`references/documentation.md`](documentation.md). `repo-review` checks against
it.

## The SDLC block in CLAUDE.md

**Every repo on these practices carries this near the top of its CLAUDE.md.**
It is load-bearing for a mechanical reason: CLAUDE.md is always in context,
while `.claude/sdlc.md` is only read when a skill happens to trigger. Without
the pointer, a session that never triggers a skill never learns the profile
exists, and starts guessing commands — the exact failure the profile prevents.

```markdown
## SDLC

This repo follows the shared SDLC practices. **`.claude/sdlc.md` is the project
profile** — the gate command, board coordinates, decision-log path, device
targets and commit authority. Read it before running commands or starting work
on a card.

The practices themselves are the `sdlc-*` plugins: how a card gets scoped and
built, how commits are prepared, how the board works, how a visual surface gets
reviewed. **Don't restate them here** — this file holds what is specific to
this repo, and wins on conflict.

### Where this repo deviates

Each line is a deliberate, recorded exception to a shared practice. Anything
not listed here follows the shared default.

- **<what>** — <one line of why>. <decision-log ID>
- **<what>** — <one line of why>. <decision-log ID>

Nothing else. A deviation that is not on this list is drift, not a choice.
```

Four rules about it:

- **Keep it short.** It is a pointer, not a summary. A summary of the shared
  practices in CLAUDE.md is the duplication this block exists to prevent.
- **"Wins on conflict" is real** and the shared skills say so too. Where this
  repo genuinely differs, CLAUDE.md is right and the skill is wrong for this
  repo — flag it rather than resolving it silently.
- **Name the profile by path.** `.claude/sdlc.md`, not "the project profile",
  so it can be opened without being hunted for.
- **The deviation list is exhaustive by construction.** Its value comes
  entirely from "anything not listed follows the default" being true. A list
  that is merely indicative is worse than none, because it licenses the reader
  to assume unlisted differences are also fine.

## Deviations: who holds what

A deviation gets recorded in more than one place, which is exactly how two
sources of truth start. The division, and it is strict:

| Where | Holds | Does not hold |
| --- | --- | --- |
| **CLAUDE.md's deviation list** | The exhaustive list, one line each, with decision IDs. **Authoritative** — it wins on conflict | The reasoning |
| **The decision log** | *Why* — the forcing constraint, what lost, when it was agreed | The list |
| **`.claude/sdlc.md`** | The operational facts a skill acts on (`Commit authority: read-only`, a target tier, a token path) | A second copy of the list |

The profile deliberately has **no deviations section**. Its fields already carry
the operational half, and a parallel list is the duplication this table exists
to prevent. A field that disagrees with the deviation list is a finding —
`repo-review` checks exactly that.

### Record it in the same change

A deviation is agreed, noted in CLAUDE.md, given its decision-log entry, and
reflected in the profile **in one change**. Not as a follow-up card: "update the
docs to match what we did" is the card that never gets done, and the window
between the code changing and the record catching up is precisely when the two
sources of truth diverge.

### When a deviation should change the shared practice instead

A deviation is a local exception. **Three repos with the same deviation is not
an exception — it is the actual practice, and the shared reference is wrong.**

So before recording one, check whether it is already recorded elsewhere. If it
is, the right fix is upward: change the shared reference, and delete the
deviation from every repo that was carrying it as a local note. Leaving three
repos each describing the same exception means the recommendation now documents
something nobody does, and every new repo starts from a default that will be
immediately overridden.

The same applies to a deviation that turns out to be straightforwardly better.
Propose it as a change to the reference rather than letting it propagate by
copying — `repo-review` surfaces the recurrence, but only if the deviations are
written down to be compared.

**But distinguish a shared choice from a shared absence.** The rule above holds
when three repos *chose* the same thing. It does not hold when three repos
simply never set something — inertia is not a practice, and a recommendation
whose whole point is "set this explicitly so a tool's default can't change under
you" is not refuted by three repos having left it implicit. Ask which it is
before changing the reference: did someone decide, or did nobody?

A worked example: three of four repos leave most Biome formatter options unset.
That is not evidence the recommendation is wrong — it is three repos carrying the
same unaddressed exposure, which is a finding against the repos, not the
reference.

**Also check the claim itself before relying on it.** A sentence in this file
asserting that repos share a convention is worth grepping. One such claim — that
these repos keep their settled decisions in a `Known, deliberate gaps` CLAUDE.md
section — turned out to be true of exactly one of four.

### What CLAUDE.md keeps, and what moves out

Once the shared plugins are installed, much of a mature CLAUDE.md is restating
them. The split:

| Stays in CLAUDE.md | Moves to a shared reference |
| --- | --- |
| This repo's architecture and module layout | The layering pattern itself |
| Its deliberate gaps, with revisit conditions | What a deliberate gap is |
| Its specific rules — a named escaping function, a hardware-naming rule | Generic conventions (`style.md`) |
| Which commands exist and what they do | That a gate must pass before done |
| Policy this repo sets — git authority, attribution | How commits get prepared |
| Its data model and its constraints | The stack and the structure |

The test: **would this sentence be true of a different repo on these
practices?** If yes, it belongs in a shared reference and CLAUDE.md should point
rather than repeat. If no, it stays — and is the reason CLAUDE.md exists.

## What does not go in the repo

- **`TODO.md`, or a markdown checklist under any other name.** The backlog is a
  board. See `references/stack.md`.
- **A `.tickets/` directory, phase folders, or a progress log.** In-flight steps
  are a session todo list; the permanent record is the card body plus the commit
  history.
- **Generated native directories**, where a prebuild step produces them.
- **A committed `CHANGELOG.md`.** Release notes live on the Releases page.
- **Build artifacts, release binaries, generated preview images.** `prep-commit`
  flags these.

## Choosing, and deviating

Pick the shape at setup and **write it into the decision log** — which shape and
why. It is the choice most expensive to reverse later, and the one most likely
to be assumed rather than decided.

Deviating from a detail inside a shape is routine and needs no ceremony.
Deviating from the shape itself, or adding one of the things listed above as not
belonging, is a decision-log entry. `repo-review` will otherwise read it as drift
and keep raising it.
