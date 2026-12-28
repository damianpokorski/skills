---
name: feature-definition
description: Turns a loose idea, review finding or design handoff into a scoped card on the project board, after a real scoping pass. Use whenever a feature or direction needs adding — "I want to build X", "let's spec out Y", "add Z to the roadmap", "turn this into tickets", "can we look at adding..." — or when a review produced findings that need somewhere to go. Works out which data structures change and what migration that implies, checks the idea against the decision log, then grills it in rounds — each question grounded in what the code actually does rather than in assumption — covering scope boundary, behaviour on failure, observability, security, and what is genuinely undesigned, before writing a card with numbered acceptance criteria. Upstream of feature-work. Does not write code.
---

# Feature definition

Gets from "we should build X" to a card worth building. Upstream of
`feature-work`.

Lighter than a ticket system — no phases, no dependency graph, no spec IDs.
But not *light*: the output is a real document, because the thinking that makes
this worth doing does not fit in a table cell. What survives from heavier
processes is the part that earns its keep: **doing the thinking before the code
exists, not after.**

The architecture worth having tends to come from an earlier round of this exact
process: an amended decision, a schema that generalised correctly, a boundary
that held. Each surfaced something a quick pass would have missed. Rushing to a
card skips the part that pays.

Read `.claude/sdlc.md` first for the board's coordinates, its columns and the
decision log's path. The card template and what each section must hold are in
`card-contract` — this skill is the process for filling it honestly.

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
  it rather than assuming. This does not stop at Step 1 — every round's
  questions get grounded the same way, and Step 4 says how.
- **Whatever prompted it** — the user's message, a `repo-review` or
  `visual-review` findings list, a design handoff, a rough note. All of it,
  before forming an opinion.

Come out with a named list: which decisions, gaps, regions or existing cards
does this brush against? That list is what makes Step 4 a real interrogation
instead of generic small-talk.

## Step 2 — Check for conflicts

Compare against every decision it touches. Usually there is no conflict, because
the idea is new ground.

When there is one, say so. Don't work around it quietly, and don't assume the
older decision wins by being older. Propose the amendment in the log's own
format and get it agreed **before** anything cites the old version. A card
citing an ID the log is about to contradict is worse than no card at all. See
`decision-log`.

If the idea needs a *new* settled decision — a format, a protocol, a boundary —
that is a log entry written now, not a side effect discovered mid-build.

## Step 3 — Data structures and migration

**Work out what this does to stored data before you start asking questions.**
The answer changes which questions matter. A feature that is free on the data
side and one that needs a breaking migration are different propositions, and the
owner should choose between them knowingly rather than discover it mid-build.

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

- **A default applies at parse time, in memory. It does not write itself to
  disk.** Where a boot-time reconciliation backfills newly-defaulted fields, it
  commonly walks only *top-level* fields. A new field on a **nested** entity
  then stays in memory until the next write touches that entry. So if the
  feature needs the field actually present on disk, that is a migration, not a
  default.
- **Hand-editable stores carry more than data.** Comments, ordering and
  formatting are part of what a user wrote. A transform that rebuilds plain
  objects discards them; one that moves the underlying nodes preserves them.
  Which one this needs is a scoping question.

### Then ask the owner

Fold these into the rounds rather than asking separately:

- **Can it be additive instead?** A rename is often an add plus a deprecation,
  which costs a field and buys a free migration. Worth proposing before
  accepting the expensive class.
- **Does existing data have to survive?** For a personal tool with one user and
  a backup, sometimes the honest answer is no — and that collapses the cost.
- **What happens to data that can't be mapped?** Dropped, defaulted, or does the
  migration refuse to run? This is the question that gets discovered at 2am
  otherwise.
- **Is a rollback needed**, or is forward-only acceptable?

Record the answer in the card's `Data` field, and make the migration itself an
acceptance criterion — a migration that works is a deliverable, not an
implementation detail of one.

## Step 4 — Grill it, in rounds

**Ask in rounds, not in one pass.** Map the idea as a decision tree. The
**frontier** is every question whose prerequisites are already settled: the ones
you can ask now without guessing at an answer you have not heard yet. Ask the
whole frontier, wait, then recompute — each answer settles a branch and unblocks
the questions that depended on it.

This scales itself, so there is no threshold to judge. A trivial idea's frontier
empties in one round. A feature that moves a boundary takes four, and the rounds
are what stop the first round's answers from being guesses. The failure to avoid
is asking a question whose prerequisite is still open, because the answer comes
back against a different question than the one that mattered.

Format every round the same way, so the owner can answer by number:

```
### Round N

1. **<the question>**
   *Suggested:* <your recommendation, where you have one>

2. **<the question>**
   *Suggested:* <...>
```

**Give a recommendation wherever you have one.** A bare question puts the whole
load on the owner; a suggested answer lets them agree in a word, or disagree
with something concrete. Use `AskUserQuestion` for the rounds whose options are
genuinely closed, and put the trade-off in the question — a rendered or ASCII
preview of two directions beats a paragraph describing either.

### Finding facts is your job, never the owner's

**Never ask for something the repo can answer.** File layout, existing patterns,
current behaviour, what a helper already does, how the nearest equivalent was
tested — look it up. The owner's time is for *decisions*. Facts are yours to
fetch, and asking for one spends attention this pass needs elsewhere.

Stronger than that: **carry the evidence into the question.**

> "The existing mute handler at `src/audio/mute.ts:40` mutes per-device and
> treats a missing app as a no-op. Should per-app mute follow that, or error?"

That beats "how should mute behave when the app is missing?", because it lets
the owner correct the **premise** as well as answer the question. A wrong
premise is the most valuable thing a round can surface, and a question with no
premise in it cannot surface one.

This is the discipline in `sdlc-core`'s `references/verification.md`, applied a
step earlier: a question you could have answered by reading, asked instead, is a
check cheaper than the claim it is checking.

### What to grill

Branches of the tree, not a checklist to read out. Ask the ones that change the
work, and ground each in what you read.

- **Why.** What problem does this solve, and for whom? If the owner cannot
  articulate it, push back — that *is* the answer, and it usually means the card
  is not ready.
- **Scope boundary.** What is actually in, versus what sounds related and isn't?
  Don't assume the obvious boundary is the real one.
- **Explicitly out.** Say it back as a list and get it confirmed. An unwritten
  boundary is not a boundary.
- **Exact behaviour.** What happens on success, and on failure? Edge cases,
  error codes, retries, what an absent or malformed input does. **This is the
  branch most often skipped**, and the one whose absence surfaces during the
  build instead of during scoping.
- **Surface area.** Which part of the system does this land in, and does that
  make it a new resource (the full checklist applies), a change to an existing
  one, or something else entirely? This decides the shape of everything below.
- **Dependencies, both directions.** Does this need another card first? Does it
  unblock one?
- **Observability.** How will anyone know this works once it ships — a log, a
  metric, an alarm, a visible state? Something nobody can see working is
  something nobody can tell has broken.
- **Security**, where the change touches auth, secrets, encryption, permissions
  or anything crossing a trust boundary. Where it touches none of them, say so
  rather than leaving it unasked.
- **Genuinely undesigned.** Anything depending on something with no shape yet?
  Name it now; don't let a card title imply a design that doesn't exist.
- **Where it physically fits**, when the project has a binding constraint — key
  space on a device, screen real estate, a fixed layout. Easy to forget and
  expensive to discover during the build.

### Confirm feasibility, don't solutionise

Read enough to say whether a thing **can** be done, and flag it where it looks
infeasible or disproportionate to what it earns. Then stop. **The card says
what, not how.**

This is a live failure mode, not a theoretical one. Having just read the
implementation to ground the questions, writing the design into the card costs
nothing and feels helpful. It isn't: it pre-commits `feature-work` to an
approach nobody reviewed, and it is the hardest kind of scope to argue with
later, because it arrives looking like a requirement.

A flagged risk is a one-line `Risk:` in `Options considered`, not a paragraph of
design.

### When the idea came from a findings list

Scope boundary and out-of-scope are mostly already answered by which findings
were confirmed, and those were verified against live source by the skill that
produced them. Don't re-run that as a second, redundant pass. The behaviour,
undesigned-dependency and placement branches still apply as normal.

### The frontier is empty when

Every branch has been visited and nothing is left assumed. Not "the questions
ran out" — check specifically that no answer in an earlier round opened a
question you then skipped past, which is how a round-based pass quietly
degenerates into a single one.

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

**Splitting has its own cost.** Extra cards mean extra reviews, extra commits
and extra closing passes, and some work spans layers too tightly coupled to
separate usefully. Flag the option with its trade-off and let the owner choose,
rather than splitting on principle. A slice that cannot be demonstrated or
tested on its own is not a slice — it is a phase wearing a card's clothes.

Propose the breakdown as a list and get sign-off before writing. Cheap to
adjust as a list, expensive to adjust as finished cards.

## Step 6 — Play it back and get it confirmed

Before writing anything to the board, summarise what the rounds settled: the
scope boundary, what is explicitly out, the data class and the migration it
implies, the acceptance criteria you are about to write, and anything still
open.

Keep it to a scannable list rather than prose. The owner is reading for the one
thing you heard wrong, and a wall of text hides exactly that. This is the last
cheap moment — a wrong assumption costs a sentence here and a rebuilt card
afterwards.

## Step 7 — Write the card

Write the body to a file first, then create the card. Two MCP gaps make this
necessary: `add_project_item` cannot create a card, and a draft's body is not a
project field. Both need GraphQL, and the runnable calls are the curl recipes
in `project-board` — not a wrapper script in the project's own language.

The sections, what each must hold, and why **Out of scope** and **Acceptance
Criteria** are the two that earn the card are in `card-contract`. The short
version:

- Scope, the confirmed out-of-scope list, open questions and the options
  weighed are the whole point of Steps 2–5. They go in the **body**, which is
  markdown and has room for all of it. A title cannot hold the output of a real
  scoping pass.
- Write what was actually confirmed, not what you assume is obvious.
- Keep **Open questions** honest. A question written down is cheap; the same
  question discovered mid-build is not. `feature-work` settles every one of
  them before writing code.

Set the fields the profile lists: status column, priority, size. A fresh card
often lands with no status at all, in the board's "No Status" lane, until one is
set. Check rather than assume.

## Step 8 — Check it is ready, and hand off

**Run the definition of ready in `card-contract` against every card you
wrote.** That list is the handoff contract: a card that passes can be picked up
and built without a single follow-up question, which is the whole purpose of
this skill. A card that fails it is unfinished work, however complete the body
looks.

The item that fails most often is `Open questions`. If one is still open, this
skill has not finished. Settle it, split it out as a spike, or park the card —
never hand it over with the question attached, because the build will answer it
with less context than you have right now.

Then across the set:

- Every piece of agreed scope maps to exactly one card — no gaps, and no two
  cards quietly covering the same ground.
- Every dependency named on a card is mutually consistent with the card it
  names.
- Every decision ID cited actually resolves to something real in the log. No
  dangling references.

Then say the card exists, with its title and column, link it, and say it passed
the readiness check. **Don't start building** — that's `feature-work`.

A trivial item that needed no scoping pass needs no scoping body: a title and a
sentence is a fine card, and readiness is judged the same way — nothing open,
nothing undesigned, nothing left for the builder to decide. But if this skill
was invoked at all, that is itself the signal the item needed thinking, so it
gets the full body.

## What this is not

It doesn't build anything (`feature-work`), doesn't verify anything visually
(`visual-review`), doesn't do the board mechanics itself (`project-board`), and
doesn't override the decision log — it's the process for amending it correctly
when a feature genuinely requires that.
