---
name: definition-of-done
description: The shared ticket template and definition of done for board cards. Use when writing a card body, when deciding whether a piece of work is actually finished, when a card needs its Done-when criteria written, or when asked what "done" means here. Read by feature-definition when it writes a card, and by feature-work and batch-work before either closes one — the two halves of the same contract.
---

# Ticket template & definition of done

One contract, read from both ends. `feature-definition` writes a card against
the template; `feature-work` closes it against the definition of done. If the
two ever disagree about what a section means, this file is what they are
disagreeing with.

Cards are **draft issues on a private board**, not repo issues — these repos
are public, GitHub has no per-issue privacy, and card bodies carry candid
internal notes. A draft has no number, so `Fixes #12` auto-linking is not
available: name the card in the commit body when a trail is wanted. The
mechanics of writing one are in `project-board`.

## The template

Front matter is a short block; everything else is markdown prose under its own
heading. Omit a section entirely rather than writing "N/A" under it.

```markdown
**Decisions:** <IDs from the decision log this is constrained by — omit if none>
**Surface:** <the area it touches: a module, a screen, a region type>
**Data:** <structures that change + the migration class: none | additive | structural | breaking>
**Depends on:** <card titles, or "nothing">

## Why

What this earns. One to three sentences, tied to a real constraint — not a
restatement of the title.

## In scope

The capability, written as what someone can do once it exists.

## Out of scope

Confirmed with the owner, not assumed.

## Open questions

What is genuinely undesigned. Omit if none.

## Options considered

Only when a fork was real. Say why the others lost.

## Done when

Observable statements, not tasks.
```

### The two sections that earn the card

**Out of scope.** An unwritten boundary is not a boundary. This is what makes
scope creep visible — it is far easier to spot a drift against a written list
than against a general sense of what the work was. Write what was actually
confirmed during scoping, not what you assume is obvious.

**Done when.** Observable statements, not tasks. "Per-app mute works from the
audio screen" is observable; "add a mute handler" is a task. Tasks belong in a
session todo list, which is where in-flight steps live; a card that lists tasks
has quietly become a progress log.

**Data** is a required answer, including when the answer is `none`. Which
structures change, and whether the change is additive, structural or breaking,
is the field that decides what the work actually costs — and a breaking
migration discovered mid-build is the most expensive thing on this list.
`feature-definition`'s Step 3 is where it gets worked out; **a migration goes in
`Done when` as a deliverable**, not as an implementation detail of one.

**Open questions** is cheap to write and expensive to skip. A question written
down costs a line; the same question discovered mid-build costs the build.
`feature-work` settles every one of them before writing code.

A title takes a prefix from the project profile and stays under ~90 characters
— the board's title column is single-line and anything past that is unreadable.
The untruncated detail goes in the body, which is markdown and has room for all
of it.

## The definition of done

A card is done when **all** of these hold. Not most.

1. **The gate passes.** The profile's `Check` command — lint, types, tests —
   run fresh, over the whole change together, not trusted from each step's own
   earlier pass.
2. **New behaviour has tests.** Pure functions wherever there is a seam; inject
   the dependency where behaviour needs real signals or clocks. A change with no
   test and no stated reason for having none is not done.
3. **Every `Done when` statement is observably true.** Checked, not assumed.
4. **Nothing from `Out of scope` crept back in.** Re-read the list against the
   diff. This is the easiest thing to miss when checking step by step, because
   each step individually looked reasonable.
5. **Every `Open question` is settled**, and the answer is written into the card
   body — not left in the session.
6. **Anything with a visual surface has been looked at.** The profile's render
   command, at review size, via `visual-review`. An automated check has never
   once caught a visual defect in these projects; looking has caught every one.
   Not optional, and not replaceable by the gate.
7. **Documentation that describes the changed behaviour is updated in this
   change** — an env var, a config field, a data shape, a route, a CLI flag, a
   default, a guide's description, a security claim. Not deferred to a card:
   the reference pages that mirror code are the ones that rot, and the gap
   between the code changing and the doc catching up is when they start lying.
   `references/documentation.md` has the triggers and the audience each document
   serves.
8. **The card body records what happened** — see below.
9. **Git is in the agreed state** — the disposition agreed at the start of the
   work item: left unstaged, staged, or committed under the authority granted
   then. Never pushed. Anything staged or committed has been through
   `prep-commit` first, and **a finding there means this item is not met** — it
   re-runs the gate, reconciles the index and reviews the conventions no linter
   checks, so it can invalidate items 1, 2 and 7 after they looked settled. See
   `feature-work`, or `batch-work` where the disposition was agreed per card up
   front.
10. **The card is in `Done`.**

### What "recording it" means

The card is the only history — there is no progress log file to append to.
Append to the body, keeping what is already there:

- **Shipped as** — the actual surface, in one line: the config keys, action
  names or route someone would search for to find this later.
- **Settled during the build** — open questions that got answered, and options
  that turned out wrong. The body should describe what was built, not only what
  was planned.
- **Found while building** — a surprise, a gotcha, a premise that turned out
  false. These are the notes people come back for, and they are the most
  valuable thing on the board.

If the build surfaced a settled decision worth keeping, it goes in the decision
log too (`decision-log`) — that is still a file. If it surfaced work that isn't
this card's job, it becomes its own card rather than a paragraph restated in
every closing summary.

## Closing several cards together

Each one passing alone does not mean the joins work. `batch-work` runs this
pass as its Phase 5; `feature-work` runs it when cards happen to land together.
Either way, before calling a batch done, one pass over the group:

- Re-read the cards together. Did two of them each reasonably assume something
  about a shared piece — a schema field, a wire type, a component prop, key
  space — that is now inconsistent because both exist? Ticket-by-ticket work
  structurally cannot catch this, because each card was verified before its
  dependents existed.
- Re-run the gate once across the whole set.
- Re-run the visual pass across the whole set, against the real configuration
  rather than a throwaway one. A feature can work perfectly and still not fit
  the layout it has to live in.

## Definition of *not* done

Worth naming, because each of these has been mistaken for done:

- The gate passes but nothing was looked at, on a change that draws something.
- Each step passed, but never together.
- `Done when` was read as a checklist of tasks and ticked off.
- The work is finished and the card body still only describes the plan.
- A gap was found during the closing pass and left, because the individual
  items technically said done.

## What this is not

It doesn't scope work (`feature-definition`), build it (`feature-work`), write
cards to the board (`project-board`), or define the commands it refers to —
those come from `.claude/sdlc.md`.
