---
name: feature-definition
description: Turns a loose idea, review finding or design handoff into a scoped card on the project board, after a real scoping pass. Use whenever a feature or direction needs adding — "I want to build X", "let's spec out Y", "add Z to the roadmap", "turn this into tickets", "can we look at adding..." — or when a review produced findings that need somewhere to go. Works out which data structures change and what migration that implies, runs a clarifying pass on scope boundary, what is explicitly out and what is genuinely undesigned, checks the idea against the decision log, and writes a card with its fields set. Upstream of feature-work. Does not write code.
---

# Feature definition

Gets from "we should build X" to a card worth building. Upstream of
`feature-work`.

Lighter than a ticket system — no phases, no dependency graph, no spec IDs.
But not *light*: the output is a real document, because the thinking that makes
this worth doing does not fit in a table cell. What survives from heavier
processes is the part that earns its keep: **doing the thinking before the code
exists, not after.**

Every piece of architecture in these projects that was worth having — an
amended decision, a schema that generalised correctly, a boundary that held —
came from an earlier round of this exact process surfacing something a quick
pass would have missed. Rushing to a card skips the part that pays.

Read `.claude/sdlc.md` first for the board's coordinates, its columns and the
decision log's path. The card template and what each section must hold are in
`definition-of-done` — this skill is the process for filling it honestly.

## Step 1 — Ground yourself

Read before asking anything:

- **The decision log.** What is already settled, and which IDs this idea
  touches. Also the deliberate gaps — if the idea sounds like fixing one, that
  gap's own revisit condition is the first question: has it actually bitten, or
  is this addressing a hypothetical?
- **The board.** Does a card already cover this, or would this subsume one?
  Check the parked columns as well as the active ones — an idea parked for a
  stated reason should be un-parked explicitly, not silently re-added as a
  second card. A `Done` card covering it means this is a change to shipped
  behaviour, not a new feature.
- **The code for the area it touches.** Where there is no decision-record entry
  to consult, the nearest existing implementation *is* the ground truth. Read
  it rather than assuming.
- **Whatever prompted it** — the user's message, a `repo-review` or
  `visual-review` findings list, a design handoff, a rough note. All of it,
  before forming an opinion.

Come out with a named list: which decisions, gaps, regions or existing cards
does this brush against? That list is what makes Step 4 a real interrogation
instead of generic small-talk.

## Step 2 — Check for conflicts

Compare against every decision it touches. Usually there is no conflict — the
idea is new ground. When there is one, don't quietly work around it and don't
assume the old decision wins because it is older: say so, propose the amendment
in the log's own format, and get it agreed **before** anything cites the old
version. A card citing an ID the log is about to contradict is worse than no
card. See `decision-log`.

If the idea needs a *new* settled decision — a format, a protocol, a boundary —
that is a log entry written now, not a side effect discovered mid-build.

## Step 3 — Data structures and migration

**Before grilling, work out what this does to stored data.** The answer changes
what you need to ask: a feature that is free on the data side and one that needs
a breaking migration are different propositions, and the owner should be
choosing between them knowingly rather than finding out during the build.

### Name what changes

Go and look, don't infer from the idea. List every structure the feature
touches:

- Schema files, tables, columns
- Event or message payloads, where the store is event-sourced
- The on-disk shape — a config file's nesting, a key's meaning
- Wire types, where they are derived rather than hand-written
- Any fixture, template or example the schema is self-tested against

"None" is a common and good answer. Say it explicitly rather than leaving the
section out, so the build doesn't rediscover the question.

### Classify the change, because the class is the cost

| Class | What it needs | Cost |
| --- | --- | --- |
| **Additive, with a default** | A new optional field with a default, its doc comment, and the template/fixture updated | Usually free |
| **Structural** | A one-time transform that rewrites existing data into the new shape | Real, but bounded |
| **Removal, rename, or reshape** | A transform *and* a decision about data that can't be mapped | The expensive one |

**Defaults cannot express the third class**, which is why it has to be named at
scoping time. A schema default silently handles "this field is new"; it has
nothing to say about "this field is gone" or "this field now means something
else".

Two traps worth checking rather than assuming:

- **A default applies at parse time, in memory — it does not write itself to
  disk.** Where a boot-time reconciliation backfills newly-defaulted fields, it
  commonly walks only *top-level* fields; a new field on a **nested** entity
  stays in-memory-only until the next write happens to touch that entry. If the
  feature depends on the field actually being present on disk, that is a
  migration, not a default.
- **Hand-editable stores carry more than data.** Comments, ordering and
  formatting are part of what a user wrote. A transform that rebuilds plain
  objects discards them; one that moves the underlying nodes preserves them.
  Which one this needs is a scoping question.

### Then ask the owner

Fold these into Step 4's round rather than asking separately:

- **Can it be additive instead?** A rename is often an add plus a deprecation,
  which costs a field and buys a free migration. Worth proposing before
  accepting the expensive class.
- **Does existing data have to survive?** For a personal tool with one user and
  a backup, sometimes the honest answer is no — and that collapses the cost.
- **What happens to data that can't be mapped?** Dropped, defaulted, or does the
  migration refuse to run? This is the question that gets discovered at 2am
  otherwise.
- **Is a rollback needed**, or is forward-only acceptable?

Record the answer in the card's `Data` field, and put the migration itself in
`Done when` — a migration that works is a deliverable, not an implementation
detail of one.

## Step 4 — Scope it, properly

Use `AskUserQuestion` and wait for real answers. Keep it short — three or four
questions, not a battery — but ask the ones that change the work:

- **Scope boundary.** What's actually in, versus what sounds related and isn't?
  Don't assume the obvious boundary is the real one.
- **Explicitly out.** Say it back as a list and get it confirmed. An unwritten
  boundary is not a boundary.
- **Surface area.** Which part of the system does this land in, and does that
  make it a new resource (the full checklist applies), a change to an existing
  one, or something else entirely? This decides the shape of everything below.
- **Genuinely undesigned.** Anything depending on something with no shape yet?
  Name it now; don't let a card title imply a design that doesn't exist.
- **Where it physically fits**, when the project has a binding constraint —
  key space on a device, screen real estate, a fixed layout. These are easy to
  forget and expensive to discover during the build.

**Offer options with their trade-offs rather than one answer.** A rendered or
ASCII preview in the question beats a paragraph describing it.

When the idea comes from a findings list, scope boundary and out-of-scope are
mostly already answered by which findings were confirmed — those were already
verified against live source by the skill that produced them. Don't re-run that
as a second, redundant pass. The undesigned-dependency and placement questions
still apply as normal.

Don't move on until these have real answers rather than assumptions.

## Step 5 — Slice it, vertically

If the idea is bigger than one card, split it before writing anything.

A **horizontal** slice is "the whole data layer, then the whole API, then the
whole UI" — nothing is demonstrable until all three land, and if priorities
shift halfway there is no usable checkpoint. A **vertical** slice is "this one
user-visible capability, built end to end through whatever layers it needs" —
independently demonstrable the moment it is done.

Default to vertical for anything with a user-facing surface. Phase horizontally
only when there is genuinely no demonstrable slice yet — pure scaffolding, a
toolchain that has nothing to demo until it exists. That exception is real, but
it is an exception.

Propose the breakdown as a list and get sign-off before writing. Cheap to
adjust as a list, expensive to adjust as finished cards.

## Step 6 — Write the card

Write the body to a file first, then create the card through whichever path the
profile names — `add_project_item` cannot create one, and a draft's body is not
a project field, so both need GraphQL or a project-local wrapper. See
`project-board`.

The sections, what each must hold, and why **Out of scope** and **Done when**
are the two that earn the card are in `definition-of-done`. The short version:

- Scope, the confirmed out-of-scope list, open questions and the options
  weighed are the whole point of Steps 2–5. They go in the **body**, which is
  markdown and has room for all of it. A title cannot hold the output of a real
  scoping pass.
- Write what was actually confirmed, not what you assume is obvious.
- Keep **Open questions** honest. A question written down is cheap; the same
  question discovered mid-build is not. `feature-work` settles every one of
  them before writing code.

Set the fields the profile lists — status column, priority, size. A fresh card
often lands with no status at all, in the board's "No Status" lane, until one
is set; check rather than assume.

## Step 7 — Verify and hand off

Before saying it's ready:

- Every piece of agreed scope maps to exactly one card — no gaps, and no two
  cards quietly covering the same ground.
- Every dependency named on a card is mutually consistent with the card it
  names.
- Every decision ID cited actually resolves to something real in the log. No
  dangling references.

Then say the card exists, with its title and column, and link it. **Don't start
building** — that's `feature-work`.

A trivial item that needed no scoping pass needs no scoping body: a title and a
sentence is a fine card. But if this skill was invoked at all, that is itself
the signal the item needed thinking, so it gets the full body.

## What this is not

It doesn't build anything (`feature-work`), doesn't verify anything visually
(`visual-review`), doesn't do the board mechanics itself (`project-board`), and
doesn't override the decision log — it's the process for amending it correctly
when a feature genuinely requires that.
