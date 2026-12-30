# Style guide

Reference data; consulted, not followed. README.md says which skills read it.

Three parts, split by who can enforce them:

- **Part 1, mechanical.** The formatter owns it. Configure it once and never
  argue about it again.
- **Part 2, judgment.** No linter can check it, so it has to be written down and
  reviewed by eye.
- **Part 3, prose.** How the writing itself reads.

## Prefer a lint rule to an instruction

**Before adding anything to Part 2, try to move it to Part 1.** A rule a static
analyser can check should be checked by one, not written down for a person or
an agent to remember.

Three reasons, and the third is the one that matters most here:

- **A lint rule cannot forget.** An instruction competes for attention with
  everything else in context; a rule runs every time.
- **A lint rule says where.** It reports the file and line. An instruction
  produces a review comment at best, and silence at worst.
- **Instructions consume context; rules do not.** Every convention written into
  a skill or a CLAUDE.md is tokens spent on every turn that loads it, and a long
  enough list stops being read. Moving a rule into the linter removes it from
  the prose budget entirely.

Most linters take custom rules: a GritQL pattern, an ESLint rule, a Semgrep
rule, or in the simplest case a `grep` in CI.

Take a structural boundary like "only this workspace may import that framework".
As a lint rule it is one pattern and it holds. As a sentence in CLAUDE.md it is
one more line nobody reads. Prefer the rule.

**What genuinely cannot move**, and belongs in Part 2 for a stated reason:

- Anything needing intent — whether an `if` is a not-found check or business
  logic, whether a boundary was deliberate.
- Anything needing the diff's context — whether a test asserts something
  meaningful, whether a comment is still true.
- Anything about absence — a missing test, a missing doc update. A linter sees
  what is there.

When you write a Part 2 convention, say in one clause why it could not be a
rule. If you cannot, it probably could be.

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
CI. `ci-cd.md` has the hook to copy and why the write-time layer is
the one that actually saves review. A repo with only the last two surfaces
formatting churn at commit time.

Three rules about the config itself:

- **Biome is the only linter and the only formatter.** Not a style preference —
  see `stack.md` for what happened when a second one was running.
- **Pin the rule set *and* the severity.** Biome's linter is on by default, but
  most recommended rules default to **`warn`**, and `biome ci` **exits 0** on a
  warning — verified on 2.6.12, where a file whose only problem is `let x = 1`
  passes `biome ci` and fails `biome ci --error-on-warnings`. A config with no
  `linter` block is therefore the exact silent-green failure `stack.md` tells as
  the reason Biome is the only linter. Set `"linter": { "rules": { "recommended":
  true } }` and either run `--error-on-warnings` in the CI task or raise the
  groups you care about to `"error"`.
- **Enable Biome's VCS integration** (`vcs.enabled`, `useIgnoreFile: true`) so
  it respects `.gitignore` rather than a hand-maintained parallel ignore list.
  **Precondition:** an ignore file must exist at the root the config resolves
  against, or Biome reports `couldn't find an ignore file`, exits 1 and checks
  nothing. In a monorepo with a per-workspace `biome.json` the `.gitignore` is
  usually at the repo root, so either keep the config at the root or put a
  `.gitignore` beside each workspace config.
- **Framework files may disable a few rules.** Svelte and Vue components
  legitimately turn off `useConst`, `useImportType` and unused-vars, because the
  compiler handles them differently. Don't "fix" this by re-enabling them.

### Decide, don't drift

Indentation and quote style are the two that most often diverge: nothing forces
either, and both are invisible once the formatter runs.

**The deviation is not the problem; the silence is.** Either choice is fine
written down as a decision. Undocumented, it propagates: each new repo copies
whichever config is nearest, and the recommendation soon describes nothing.

So when a repo disagrees with the table above, the finding is usually "not
recorded in the decision log", not "wrong". `repo-review` surfaces it;
`decision-log` records it; neither changes the setting without being asked.
**Don't copy a `biome.json` from a nearby repo without checking which choice
you've picked up.**

## Part 2 — Judgment (no tool checks this)

The conventions a reviewer has to read the diff to catch. `prep-commit` works
from this list, and it is the part of that skill no tool can do for it.

**Several items below are lint candidates, not permanent residents.** Each is
marked **[lintable]** where a static analyser could enforce it today. Moving one
into the linter is strictly better than leaving it here: it gains a file and a
line number, and it stops costing context on every turn. Treat the marks as a
backlog for whoever next touches a repo's lint config.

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
  even when a section is trivial. A rule, not a suggestion, and the single most
  common thing a diff review catches. **[lintable]** — the most valuable one to
  move, precisely because it is caught so often by eye.
- **Mock only the I/O-touching parts of a module**, never pure logic you
  actually want exercised. Import the pure functions *before* the mock call,
  since static imports hoist above it.
- **Cover the guard clauses**, not just the happy path. Not exhaustively.
- Don't over-invest on mocking: nothing beyond the test runner's own `mock` /
  `spyOn`.
- **Coverage is gated at 80%, as a per-file floor** — which is what the runner
  can express, and is stricter than an 80% aggregate. See `ci-cd.md` for the
  per-file versus aggregate trap. A project may waive it, as a recorded
  deviation.
- `bun test ./src --isolate` — both the explicit path and the flag are
  load-bearing. See `stack.md`.

### Frontend

- **Runes only** (`$props()`, `$state()`, `$bindable()`, `$derived()`,
  `{@render}`), not `export let` or `on:click`. Existing legacy files don't need
  migrating incidentally. **[lintable]** — both legacy forms are syntax, so a
  rule can find them and a comment can exempt the known files.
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
- **Styling is scoped `<style>` blocks referencing design tokens**, never
  literals and never a utility framework. See `design-system`. **[lintable]** —
  a colour literal in a `<style>` block is a pattern match, as is a utility
  class attribute.
- **Accessibility is not a separate pass.** Interactive primitives carry a label
  and a role; tests query by role and label, never by test id. WCAG 2.2 AA is
  the floor for every visual surface — thresholds, target sizes and what
  enforces them are in `targets.md`.

### Prose and naming

- **No emoji** in code, comments, documentation, commit messages or CI
  output. A glyph the design specifies for a UI element (a tick on a quick-log
  button, a flame on a streak counter) is a design decision, not decoration;
  it is recorded in the design handoff or the decision log and is not a
  violation. **[lintable]** for everything outside UI source: `sdlc doctor`
  reports the rest as notes to check against the design.
- **Commit messages explain intent, not content.** The reader has the diff.
- **Omit a scope rather than invent one.**
- Internal package deps use `workspace:*`. Deps shared across two or more
  workspaces go in the root `catalog:`. **[lintable]** — both are a check over
  `package.json` files.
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

Check the project's own rules before assuming any of these apply. They are
examples of the category, not universals.

## Part 3 — Prose

Applies to everything written for a reader: skills, CLAUDE.md, card bodies,
decision entries, commit messages, PR descriptions, and the replies an agent
gives. **Follow ISO 24495-1:2023** (*Plain language — Part 1: Governing
principles and guidelines*). Its four principles, and what each asks of this
kind of writing:

| Principle | The test |
| --- | --- |
| **Relevant** | Does the reader need this sentence to act? Cut what is only interesting |
| **Findable** | Can they locate it by scanning headings and the first line of each paragraph? |
| **Understandable** | Can they get it on one read, without holding a clause open? |
| **Usable** | Can they do the thing afterwards without re-reading? |

Concretely, the habits that break *understandable* in technical writing:

- **One idea per sentence.** Aim for 15–20 words on average. Long is not wrong,
  but a long sentence should be long because the idea is, not because two ideas
  share it.
- **Avoid the embedded aside.** A pair of em-dashes asks the reader to hold the
  main clause open while they read a second one. One per paragraph is a tool;
  one per sentence is a tic. Prefer a full stop, a colon, or a list.
- **Say it positively.** "Record every deviation" beats "a deviation that is
  not recorded is not a choice". Double negatives force the reader to resolve
  them before they can act.
- **Front the instruction.** Put what to do first and the reasoning after, so a
  reader who already agrees can stop reading.
- **Name the thing.** Prefer the concrete noun to the nominalisation: "decide"
  over "make a determination", "check" over "perform a verification".

**"Unless necessary" is a real exemption, not a loophole.** Three cases where
precision wins over plainness, and they should be the only ones:

- A term of art with no plain synonym — `projection`, `tombstone`, `idempotent`.
  Use it and define it once.
- An exact value that must not be paraphrased — a command, a threshold, an id,
  an API field name.
- A distinction that collapses if simplified — "reported, not gated" means
  something "not fully covered" does not.

Measure rather than assume. Average sentence length, the count of sentences
over 30 words, and em-dashes per 100 words are all greppable, and all three
drift upward as a document is edited.

## Deviating

A deviation is allowed; a silent one is not, and the division is the same here
as everywhere: **CLAUDE.md's deviation list is authoritative, the decision log
holds the reasoning, and the operational fact goes wherever a tool reads it** —
for Part 1 that is `biome.json`. `authority.md` § "Deviations: who holds
what" is canonical. The project's CLAUDE.md owns its own conventions and wins on
conflict. Written nowhere, the next reader has to infer the rule from a sample
size of one.
