# The preferred stack

Reference data. Two skills read it: `project-setup` configures a repo onto this
stack, and `repo-review` assesses one against it. It lives here, outside both,
so neither has to borrow it from the other.

Treat these choices as settled and don't re-decide them per project. You may
deviate. Record each deviation in the decision log with its reason.

| Layer | Choice | Not |
| --- | --- | --- |
| Package manager | Bun workspaces | npm, yarn. pnpm only where a framework forces it (Expo) |
| Tool versions | `mise.toml` as the single source of truth | hand-pinned versions in CI, `.nvmrc` |
| Task running | `mise run <task>`, or `vp run --filter <ws>` in a Bun monorepo | make, turbo, nx |
| Lint + format | **Biome, and only Biome** | ESLint, Prettier, oxlint, oxfmt |
| Types | TypeScript, `strict` | `any` as an escape hatch, `// @ts-ignore` |
| Unit tests | `bun:test`, colocated `<file>.test.ts` | Vitest, Jest (except where the framework forces it) |
| E2E | Playwright, scoped to critical paths | exhaustive UI coverage |
| Visual regression | Playwright `toHaveScreenshot()`, baselines committed | Chromatic, Percy, any paid service |
| HTTP layer | Elysia + TypeBox for request/response | zod for route validation |
| Data at rest | zod with per-field `.default()` | TypeBox |
| Frontend | SvelteKit static SPA, Svelte 5 runes | legacy `export let` / `on:click` |
| Persistence | Human-editable YAML via the `yaml` package's `Document` API | a database process, unless there is a real second service |
| Commits | Conventional Commits, enforced by commitlint in a `commit-msg` hook | free-form subjects |
| Versioning | semantic-release from commit history | hand-bumped `package.json`, committed `CHANGELOG.md` |
| Container | Multi-stage `base → deps → builder → runtime`, `VOLUME /data`, `HEALTHCHECK` | docker-compose for a single service |
| Docs site | Astro Starlight in `apps/docs`, content in root `.articles/` | a docs folder nobody builds |
| CI | One sequential GitHub Actions job, actions pinned to commit SHAs | a matrix at this scale, checks that exist only in a workflow |
| Coverage | Gated at **80%** per workspace | reporting-only |
| Dependency updates | Dependabot, grouped, minor/patch auto-merged | manual bumps, or an unreviewed major |
| PR hygiene | A `.github/pull_request_template.md` | a template that restates the CI gate |
| Backlog | A private GitHub Projects board of draft cards | `TODO.md`, a markdown checklist anywhere in the repo |

## Decided per project, not pre-settled

The table leaves four slots open. These are **decision points, not defaults**.
Each project picks one and records it. `repo-review` treats an unrecorded choice
as drift.

### Visual direction

The first question for anything with a frontend, and the one most often
answered by accident. Five legitimate answers:

| Answer | Right when |
| --- | --- |
| **Adopt the shared/in-house system** | One exists and is ready. Strongest option — tokens already proven against real content |
| **Adopt from a sibling project** | No shared system yet, but a sibling's direction has survived a real build |
| **Hand-rolled tokens** | A small project with an opinionated look and no system to inherit |
| **A component library** | The project's value isn't in how it looks. Costs the look, buys the time |
| **None** | A CLI, a daemon, a library. No visual surface — don't invent a need |

**A shared system that exists but isn't finished is its own answer: "not yet".**
Check whether it is ready rather than assuming either way. Until it is:

- Don't import it or copy its built output into a project.
- Don't propose it for a new project because it is nearly ready.

To adopt one early, ask the owner and write a decision-log entry. Never decide it
mid-build.

`design-system` covers how to choose one and how to work within it. The profile
records which was chosen.

### Component system

Separate from the visual direction, and frequently conflated with it. A project
can take tokens from a design system and still own every component, and that is
the common case. Decide and record both:

- **Tokens only** — the system supplies colour, spacing, type, radius,
  duration; components are the project's own, hand-rolled and scoped. The
  default here.
- **Tokens and components** — the system supplies both. Faster, and the
  project's markup now follows someone else's upgrade cycle.

Tokens-only usually wins for one specific reason: **a utility framework's
default scales actively fight a deliberate token system.** One of the two has to
give. Projects that have fought this removed the framework entirely and
hand-rolled every component against the tokens.

### Formatting choices

Indentation and quote style. See `references/style.md` — the recommendation is
there, and so is the reason an unrecorded deviation propagates.

### Migration regime

How stored data changes shape over time. Decide it once, record it, and write it
into the profile — `feature-definition`'s Step 3 classifies every card's data
impact against it, so a wrong answer here mis-prices every feature.

| Regime | How a change lands | Breaks on |
| --- | --- | --- |
| **Schema defaults only** | A new optional field with a default; existing data picks it up at parse time | Removal, rename, or a changed meaning — defaults cannot express any of them |
| **Defaults + one-time transforms** | Additive via defaults; shape changes get a transform that runs once and is a no-op thereafter | Nothing, but each transform is code someone has to keep correct |
| **Versioned migrations** | An ordered, numbered set applied in sequence, with the applied version recorded | Nothing, at the cost of real ceremony |
| **Append-only event log** | Nothing is updated in place; a change is a new event, and read models are rebuilt from the log | Needing to *remove* history — a delete is a tombstone event, not a deletion |

Most projects use one of the first two. **"Defaults only" is a trap worth
naming.** It is genuinely free until the first rename — at which point no
mechanism exists, and someone invents one under pressure. Deciding up front that
transforms are allowed costs nothing and removes that moment.

Where the store is an append-only log, the hard rule is that **rows are never
updated or deleted outside a versioned log migration** — projections are
rebuildable, the log is not.

## Five lessons paid for the hard way

These are the ones to actually check rather than assume, because each has
already cost something in a real project.

**Biome only.** `vite-plus` ships `oxlint` and `oxfmt` in its `bin`, so a repo
can have them from its first commit without ever opting in. One project ran two
formatters back to back in its pre-commit hook and split its own codebase into a
50/50 tabs-and-spaces mix; its `lint` script meanwhile exited zero on a
`debugger` statement, because oxlint's defaults classify everything as a
warning. Neither can be uninstalled while `vite-plus` is a dependency — they are
simply never invoked. If you find yourself adding a `lint`, `fmt` or `staged`
block to `vite.config.ts`, that is the regression.

**`bun test` needs an explicit `./`-prefixed path.** Bare `bun test` can
double-count matching files. Always `bun test ./src`.

**`mock.module` is process-global and irreversible.** It is not file-scoped, and
calling it again with the original export does not undo it. Any repo with both
controller tests (which mock a service module) and service tests (which import
the real class) needs `--isolate` on every test script, or the two silently
contaminate each other.

**A schema default does not write itself to disk.** It applies at parse time, in
memory. Where a boot-time reconciliation backfills newly-defaulted fields onto
disk, it commonly walks only *top-level* fields — a new field on a **nested**
entity stays in-memory-only until the next write happens to touch that entry.
Code that assumes the field is present on disk works in testing, where entries
get rewritten, and fails on a real file nobody has edited since. If presence on
disk matters, it is a migration, not a default.

**Backlog on a board, not in a file.** A `TODO.md` becomes stale the moment work
starts happening anywhere else. Every project on these practices migrated its
checklist onto a board card-for-card and deleted the file. Don't recreate it,
and don't park follow-up work in a markdown checklist under a different name.

## How a difference gets classified

`project-setup` and `repo-review` both need this distinction. It is what
separates a finding from a fact:

- **Deliberate** — recorded in the decision log or CLAUDE.md. Not a finding.
  Check the entry still describes reality.
- **Forced** — the framework requires it (pnpm under Expo). Not a finding, but
  it should be in the log if it isn't.
- **Inherited** — arrived with a dependency and was never chosen. This is the
  real target. Check what each script *actually* invokes, not what its name
  suggests.
