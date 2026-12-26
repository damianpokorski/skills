# Style guide

Reference data, consulted rather than followed. Read by `project-setup` when
configuring a repo, `repo-review` when assessing one, and `prep-commit` when
reviewing a diff for the conventions no tool checks.

Split into two halves, and the split matters: the first is **mechanical** and
belongs to Biome, so it is configured once and never argued about again. The
second is **judgment**, which no linter can check, which is why it has to be
written down and reviewed by eye.

## Part 1 — Mechanical (Biome owns this)

`biome.json` is the single source of truth. Recommended settings:

| Setting | Value |
| --- | --- |
| `formatter.indentStyle` | `space` |
| `formatter.indentWidth` | `2` |
| `formatter.lineWidth` | `100` |
| `javascript.formatter.quoteStyle` | `double` |
| `javascript.formatter.semicolons` | `asNeeded` |
| `javascript.formatter.trailingCommas` | `all` |

Set these explicitly rather than relying on Biome's defaults. A default that
changes between Biome versions reformats the whole repo in one commit, and the
diff buries whatever real change rode along with it.

**Formatting is enforced at three points, not one** — a `PostToolUse` hook as
files are written, the pre-commit hook over staged files, then `biome ci .` in
CI. `references/ci-cd.md` has the hook to copy and why the write-time layer is
the one that actually saves review. A repo with only the last two surfaces
formatting churn at commit time.

Three rules about the config itself:

- **Biome is the only linter and the only formatter.** Not a style preference —
  see `references/stack.md` for what happened when a second one was running.
- **Enable Biome's VCS integration** (`vcs.enabled`, `useIgnoreFile: true`) so
  it respects `.gitignore` rather than a hand-maintained parallel ignore list.
- **Framework files may disable a few rules.** Svelte and Vue components
  legitimately turn off `useConst`, `useImportType` and unused-vars, because the
  compiler handles them differently. Don't "fix" this by re-enabling them.

### Decide, don't drift

Indentation and quote style are the two that diverge in practice, because
nothing forces either and both are invisible once the formatter runs. A repo
picks one at its first commit — usually by copying whichever config was nearest
— and nobody revisits it.

**The deviation is not the problem; the silence is.** Either choice is fine
written down as a decision. Undocumented, it propagates: the next repo copies
the config, and the one after that copies a different one, and now the
recommendation describes nothing.

So when a repo disagrees with the table above, the finding is usually "not
recorded in the decision log", not "wrong". `repo-review` surfaces it;
`decision-log` records it; neither changes the setting without being asked.
**Don't copy a `biome.json` from a nearby repo without checking which choice
you've picked up.**

## Part 2 — Judgment (no tool checks this)

The conventions a reviewer has to read the diff to catch. This is
`prep-commit`'s checklist, and the reason that skill's value is the fuzzy half.

### Layering

Strict **Controller → Service → Repository** per feature, instantiated manually
at module scope. No DI container.

- **Controller** — route prefix, request/response schemas, named response
  models, thin handlers that only delegate. A resource that references another
  takes that other resource's **repository**, not its service: repositories are
  the shared, side-effect-free interface between resources.
- **Service** — business logic. Existence checks, cross-resource validation,
  cascade behaviour, ID generation, defaulting, API-shape transforms. No direct
  store access.
- **Repository** — thin store wrappers only. No business logic.
- **The rule of thumb:** if you are writing an `if` that isn't a not-found
  check, it belongs in the service, not the repository.
- A stateless capability with no persisted state still gets its own class,
  instantiated the same way, so the standard mocking pattern applies unmodified.

### Validation, two layers that must not be conflated

- **Route schemas** use the HTTP framework's own types (TypeBox under Elysia) —
  because TypeBox *is* JSON Schema, so the OpenAPI spec emits with no conversion
  step. That is the reason, not taste.
- **Data at rest** uses zod with per-field `.default()` — the YAML or on-disk
  shape, env vars, uploaded files. Defaults and `safeParse` are what make
  hand-edits and newly-added fields forward-compatible.

Don't introduce zod for route validation.

### Errors

Centralised: an abstract `HttpError` base carrying an HTTP status, concrete
subclasses thrown directly from services, and one plugin that registers a
response model per error type and maps any `HttpError` to `{ status, message }`.
New error types extend the base and get registered.

### Tests

- **Colocated**, `<file>.ts` → `<file>.test.ts`.
- **Explicit `// Arrange` / `// Act` / `// Assert` sections in every test body**,
  even when a section is trivial. This is a rule, not a suggestion — and it is
  the single most common thing a diff review catches.
- **Mock only the I/O-touching parts of a module**, never pure logic you
  actually want exercised. Import the pure functions *before* the mock call,
  since static imports hoist above it.
- **Cover the guard clauses**, not just the happy path. Not exhaustively.
- Don't over-invest on mocking: nothing beyond the test runner's own `mock` /
  `spyOn`.
- **Coverage is gated at 80% per workspace** — see `references/ci-cd.md`. This
  reverses an earlier "no coverage thresholds" position; a project may still
  waive it, as a recorded deviation.
- `bun test ./src --isolate` — both the explicit path and the flag are
  load-bearing. See `references/stack.md`.

### Frontend

- **Runes only** (`$props()`, `$state()`, `$bindable()`, `$derived()`,
  `{@render}`). Not `export let` or `on:click`. Existing legacy files don't need
  migrating incidentally.
- **Components are pure and controlled**: props in, callback props out
  (`onsave`/`oncancel`), no internal fetch calls. The parent route owns
  persistence and API orchestration. A component whose entire job is a live
  check is the one deliberate exception.
- **Wire types derived from the typed client are the source of truth** for API
  shapes. Bind form fields directly to primitive props rather than introducing a
  separate edit-model layer, unless a feature's shape genuinely diverges.
- **Shared cross-route state is one singleton class** using runes, not a
  per-route local.
- **Global keyboard handling lives in the root layout**, not in the component it
  serves, since it must work regardless of route and before that component
  exists in the DOM. Always guard against the event target being a form field.
- **Styling is scoped `<style>` blocks referencing design tokens** — never
  literals, never a utility framework. See `design-system`.
- **Accessibility is not a separate pass.** Interactive primitives carry a label
  and a role; tests query by role and label, never by test id. WCAG 2.2 AA is
  the floor for every visual surface — thresholds, target sizes and what
  enforces them are in `references/targets.md`.

### Prose and naming

- **No emoji.** Anywhere — UI, docs, comments, commit messages.
- **Commit messages explain intent, not content.** The reader has the diff.
- **Omit a scope rather than invent one.**
- Internal package deps are `workspace:*`; deps shared across 2+ workspaces go
  in the root `catalog:`.
- **One implementation, not two.** Before writing something that already exists,
  use the existing one. Duplicate only with a stated reason, in a comment at the
  copy — a rule implemented at nine call sites is a rule that gets forgotten at
  one of them.

### Things that are deliberately absent

Each of these gets proposed as an obvious improvement. Each was declined:

- A DI container
- A centralised API error/toast handler (the `{ data, error }`
  destructure-and-guard pattern is ad hoc on purpose; a reasonable future
  improvement, not required for new features)
- An icon library, fetched favicons, CDN fonts
- docker-compose for a single service
- A committed `CHANGELOG.md`, or a `package.json` `version` field

Check the project's own rules before assuming any apply — these are examples of
the category, not universals.

## Deviating

A deviation is allowed; a silent one is not. Part 1 deviations go in
`biome.json` **and** the decision log. Part 2 deviations go in the project's
CLAUDE.md, which owns its own conventions and wins on conflict — the shared
skills say so explicitly. What they must not do is live only in the code, where
the next reader has to infer the rule from a sample size of one.
