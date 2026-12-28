# Documentation

Reference data. Read by `project-setup` when scaffolding, `repo-review` when
assessing, and `feature-work` before a change that touches documented
behaviour.

The failure this prevents is not missing documentation. It is **documentation
written for the wrong reader** — a README that opens with `bun install`, a
CONTRIBUTING that explains what the product is, a reference page nobody updated
when the field it documents was renamed.

## Who each document is for

Every document has exactly one primary audience. Content that doesn't fit a
document's audience moves to the document where it does. Don't append it.

| Document | Audience | Holds | Never holds |
| --- | --- | --- | --- |
| `README.md` | **Consumers** — deciding whether to use it, then running it | What it is, what it does, how to run the *released* artifact, configuration reference | Clone-and-build steps, repo layout, test commands |
| `CONTRIBUTING.md` | **Developers** — working on it | Clone → tools → install → run → build → test, the scripts table, project structure, the mise steps | What the product is for |
| `CLAUDE.md` | **Agents and maintainers** | Conventions, layering, deliberate gaps, policy, the SDLC block and deviation list | Anything true of a different repo |
| `docs/decisions.md` | **Future maintainers** | Why each settled choice was made, what lost | A to-do list |
| `docs/data-model.md` | **Anyone touching storage** | Entities, columns, payloads, write paths | New scope |
| `docs/development.md` | **Developers going deeper** | Module-by-module layout, how to add one more of a thing, the testing approach | Getting started |
| `.articles/` → docs site | **Users**, published | Getting started, guides, concepts, reference | Internal reasoning |

### README is not for developers

The single most common mistake, and the reason this table exists.

A consumer arriving at the README wants three things in this order: **what is
this, does it solve my problem, how do I run it.** For a self-hosted app
"how do I run it" is the container image and its configuration — not
`git clone`. Anyone who wants to build from source is a developer, and
**developers belong in `CONTRIBUTING.md`**. Leave one line in the README
pointing there.

So the README carries the configuration reference (a consumer needs it) and
CONTRIBUTING carries the build (a consumer doesn't). Getting this backwards
produces a README whose first screen is irrelevant to almost everyone who reads
it.

### What CONTRIBUTING owes a developer

Enough to go from a clean clone to a passing test run without asking anyone:

- **Tool installation via mise** — `mise install` reading `mise.toml`, which is
  the single source of truth for versions. Name the step explicitly; a
  developer who installs the wrong runtime version debugs for an hour.
- **The hook install step.** Hooks are committed but inert until someone runs
  the install command in *their* clone. Say which command, and say that CI is
  the backstop for people who skip it.
- **The scripts table** — every task, what it does, when you'd run it.
- **Project structure** — where things live, briefly. The deep version is
  `docs/development.md`.
- **How to run it locally**, including anything that must already be running.

## Keeping documentation in sync

**A change that alters documented behaviour updates the documentation in the
same change.** Don't file it as a follow-up card. "Update the docs" is the card
that never gets done, and a reference page starts lying the moment the code
moves without it.

Any of these means a doc edit belongs in this diff:

- An **environment variable** added, removed, renamed, or given a new default
- A **configuration field** or its default, in a schema or a template
- A **data shape** — a table, column, event payload, or on-disk structure
- A **route** or its request/response shape
- A **CLI flag** or command
- **User-visible behaviour** a guide describes
- A **security property** a reference page claims

The audience table above says which document. Often it is more than one: a new
config field is a README reference entry and a docs-site reference page, and
sometimes a data-model section too.

**Check before assuming nothing is documented.** Grep the docs for the thing
being changed rather than relying on memory of what exists:

```bash
grep -rn "<the field, var or route>" README.md CONTRIBUTING.md docs/ .articles/ 2>/dev/null
```

## The docs site

A project that publishes user documentation uses four sections, in this order:

```
.articles/
  01-getting-started/   install, first run, the shortest path to working
  02-guides/            task-shaped: "how do I do X"
  03-concepts/          the model the user needs in their head
  04-reference/         exhaustive and boring: env vars, data schema, HTTP API, security
```

Numbered folders sort on disk; the numeric prefix is stripped from URLs.
Content lives in the repo root and is symlinked into the site app, so it is
editable without touching the site.

**`04-reference/` is the part that rots**, because it is the part that mirrors
code. It is also the part people actually rely on. The sync rule above exists
mostly for it.

## The data-model document

**Any project whose persisted structure is more than trivial gets one.** A
single config file with five fields does not need it; anything with relations,
event payloads, projections or a migration history does.

It lives at `docs/data-model.md` and is **a reference, not a decision**. Every
entity in it traces back to a decision-log ID or a card. If something in it
looks like it invents scope, that is a bug in the document, not new scope —
flag it rather than building to it.

### What it contains

1. **How to use it** — what it traces to, what its type notation means, and
   where the validation boundary actually is.
2. **The core structures**, grouped by domain area rather than alphabetically.
3. **The payload or event catalog**, if the store is event-sourced — envelope
   first, then payloads.
4. **At least one write-path trace**, end to end. One concrete example of a real
   operation moving through the layers is worth more than any amount of prose
   about the layering.

### Four conventions worth copying

- **State where validation lives, don't duplicate it.** Where a decoder is the
  validation boundary, say so and mark the column "domain-validated" rather
  than also encoding it as a database constraint. Duplicating it means every
  new value needs a migration *and* a decoder change instead of just the
  decoder change.
- **Keep types pragmatic, not exhaustive SQL.** State once, at the top, which
  types the storage engine practically uses for strings, ids, timestamps,
  booleans and JSON-in-text. Then don't restate it per column.
- **Distinguish write paths explicitly.** Where some tables are projections
  rebuilt from an event log and others are plain mutable bookkeeping, label each
  and warn against mixing them. Confusing the two corrupts data, where most
  documentation errors only confuse a reader.
- **Carry `VERIFY` markers across** from the decision log. Where a section
  documents a mechanism that is still undesigned, it should state the
  boundary precisely and not pretend to resolve it.

### Diagrams

**Mermaid, in the markdown.** It renders on GitHub and in the docs site, diffs
as text, and needs no toolchain. Three types cover nearly everything:

| Type | For |
| --- | --- |
| `erDiagram` | Tables and their relations — the bulk of it |
| `classDiagram` | Payload and type shapes, including discriminated unions |
| `sequenceDiagram` | A write path, end to end, through the real layers |

**Where necessary, not everywhere.** A diagram earns its place when prose would
make the reader assemble the picture themselves: cardinality across five tables,
or the order of a transaction's steps. A diagram that restates a two-column
table is noise, and it is noise somebody now has to keep in sync.

One sequence diagram of a real operation is usually the highest-value diagram in
the whole document, because it is the only place the layers are shown actually
working rather than described separately.

## Deviating

The audience split and the sync rule are defaults. A project may differ, so
long as the deviation list records it with a reason.

Two things are conditional rather than default, so their absence needs no
entry: a published docs site, and a data-model document where the storage is
genuinely trivial.
