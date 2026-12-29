---
name: card-contract
description: The shared ticket template, the definition of ready and the definition of done for board cards. Use when writing a card body, when deciding whether a card is ready to pick up, when deciding whether a piece of work is actually finished, when a card needs its acceptance criteria written, or when asked what "ready" or "done" means here. Read by feature-definition before it hands a card over, and by feature-work and batch-work before either starts or closes one.
---

# Card contract

One contract, read from both ends. `feature-definition` writes a card against
the template and hands it over against the **definition of ready**;
`feature-work` closes it against the **definition of done**. If the two ever
disagree about what a section means, this file is what they are disagreeing
with.

**A ready card is workable without a single follow-up question.** That is the
whole point of the split: every decision belongs to scoping, and anything a
builder has to ask was something scoping failed to settle. Asking it mid-build
costs more and is answered with less context.

Cards are **draft issues on a private board**, not repo issues. Where the repo
is public, anything opened there is world-readable: GitHub has no per-issue
privacy, and card bodies carry candid internal notes.

A draft has no number, so `Fixes #12` auto-linking is unavailable. Name the card
in the commit body when you want a trail. The mechanics of writing one are in
`project-board`.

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

The capability, written as what someone can do once it exists. Atomic bullets,
one capability each, three to seven of them. A bullet that could be its own
card probably should be.

## Out of scope

Confirmed with the owner, not assumed.

## Open questions

What is genuinely undesigned. Omit if none.

## Options considered

One labelled line each — `Decided:`, `Rejected:`, `Risk:`. Omit if nothing is
notable.

## Acceptance Criteria

- **AC1:** <observable, binary, independently checkable>
- **AC2:** ...
```

### The two sections that earn the card

**Out of scope.** An unwritten boundary is not a boundary. This is what makes
scope creep visible — it is far easier to spot a drift against a written list
than against a general sense of what the work was. Write what was actually
confirmed during scoping, not what you assume is obvious.

**Acceptance Criteria.** Observable statements, not tasks. "Per-app mute works
from the audio screen" is observable; "add a mute handler" is a task. Tasks
belong in a session todo list, which is where in-flight steps live, and a card
that lists tasks has quietly become a progress log.

Three rules make them usable rather than decorative:

- **Number every one `AC1`, `AC2`, `AC3`**, in bold, followed by a colon. The
  number is the point: a commit body, a review comment or a closing check cites
  `AC3` instead of quoting its text. An unnumbered list forces everyone to
  quote, and quoted criteria drift from the card.
- **Each one is binary** — it passes or it fails. "Mostly works", "performance
  is acceptable" and "the UI is clean" are not criteria, because two people
  score them differently.
- **Each one is independently checkable.** If AC2 can only be judged by first
  assuming AC1 passed, they are one criterion written as two.

### Keep the scoping residue short

`Options considered` and the notes added at close stay in the body permanently.
On a private board with no separate archive, they are the only record of why
the card looks the way it does, and they are what people come back for.

**Staying permanent is exactly why they have to stay short.** One labelled
sentence each — `Decided:`, `Rejected:`, `Risk:` — never paragraphs. A wall of
text in a card nobody prunes is what makes the next reader skip the section
entirely, which costs more than the notes were worth.

A scope call stays in `Out of scope`, not relabelled in here. Two homes for one
fact is how the two drift apart.

The numbering is mechanically checkable, so check it rather than trusting it:

```sh
grep -c '^- \*\*AC[0-9]\+:\*\*' body.md
```

### Two more that decide the cost

**Data** is a required answer, including when the answer is `none`. It names
which structures change and whether the change is additive, structural or
breaking — and that classification is what prices the work. A breaking migration
discovered mid-build is the most expensive thing on this list.
`feature-definition`'s Step 3 works it out. **A migration goes in the acceptance
criteria as a deliverable**, not as an implementation detail of one.

**Open questions** is a *working* section, and the only one that must be empty
by the time the card is handed over. It is cheap to write and expensive to skip
while scoping — a question written down costs a line, and the same question
discovered mid-build costs the build. But it is a record of what scoping has
not finished, so a card still carrying one is not ready. See below.

A title takes a prefix from the project profile and stays under ~90 characters
— the board's title column is single-line and anything past that is unreadable.
The untruncated detail goes in the body, which is markdown and has room for all
of it.

## The definition of ready

A card may be picked up when **all** of these hold. `feature-definition` checks
them before handing over; `feature-work` and `batch-work` check them before
starting.

1. **`Open questions` is empty or absent.** Nothing is awaiting an answer. This
   is the item the rest of the list mostly reduces to.
2. **Nothing in the card is undesigned.** No section depends on a shape that
   does not exist yet. A card whose title implies a design nobody has drawn is
   the most expensive kind of not-ready, because it looks finished.
3. **Every acceptance criterion is numbered, binary and independently
   checkable**, and none of them needs a decision in order to be *interpreted*.
   "Handles errors sensibly" is a question wearing a criterion's clothes.
4. **`Out of scope` is written, and was confirmed rather than assumed.**
5. **`Data` is answered, including when the answer is `none`**, with the
   migration class named. Where it is structural or breaking, the migration is
   itself an acceptance criterion.
6. **Every decision ID cited resolves** to something real in the log, and none
   of them is about to be amended.
7. **Dependencies are named and consistent**, and nothing depends on a card that
   has not been written.
8. **No placeholder survives.** `TBD`, "decide during the build", "as
   appropriate", "a sensible default", "or similar" — each is a decision moved
   onto the builder, and each is a readiness failure however reasonable it
   sounds.
9. **It is in a column that means ready**, not a parked or triage one.

### What to do when something genuinely cannot be settled

This happens, and the answer is never to ship the card anyway with the question
attached. Two legitimate routes:

- **Make it a spike.** Where the unknown needs work to resolve rather than a
  decision, its own card's deliverable is *the answer* — `AC1: we know whether
  X holds, written up in the card body`. The feature card gets written
  afterwards, against what the spike found. A spike is honest about having an
  unknown; a feature card with an open question is pretending not to.
- **Park it.** Where the blocker is external or simply not now, the card stays
  out of the ready column with the blocker named. `feature-definition` checks
  the parked columns, so it surfaces again rather than being lost.

**Never a third option.** A card that is handed over with an open question has
moved a scoping decision into the build, where it will be answered by whoever
is holding it, with less context, under more pressure, and without the owner.

### When a card turns out not to be ready

Cards predate this contract, premises go stale, and a dependency can land
differently than its card said. When `feature-work` finds a card that fails the
list, the fix is a scoping pass, not an improvised answer: stop, say which item
failed, and route it back through `feature-definition`. Answering it yourself is
the exact failure this split exists to prevent, and it is invisible afterwards
because the card ends up looking like it was always that way.

## The definition of done

A card is done when **all** of these hold. Not most.

1. **The gate passes.** The profile's `Check` command — lint, types, tests —
   run fresh, over the whole change together, not trusted from each step's own
   earlier pass.
2. **New behaviour has tests.** Pure functions wherever there is a seam; inject
   the dependency where behaviour needs real signals or clocks. A change with no
   test and no stated reason for having none is not done.
3. **Every acceptance criterion is observably true.** Checked, not assumed —
   and checked by a method the claim deserves. A criterion about language is not
   verified by a term-list grep, and the file set searched must be the file set
   the criterion names. See
   [`references/verification.md`](../../references/verification.md). Report the
   result by number, so `AC3` is either met or it is not.
4. **Nothing from `Out of scope` crept back in.** Re-read the list against the
   diff. This is the easiest thing to miss when checking step by step, because
   each step individually looked reasonable.
5. **Anything that came up during the build is settled and written into the
   card body**, not left in the session. A ready card started with none open, so
   whatever is open at the end arose during the work — and that is precisely
   what nobody remembers a week later.
6. **Anything with a visual surface has been looked at.** The profile's render
   command, at review size, via `visual-review`. In practice an automated check
   has never caught a visual defect; looking has caught every one. Do it every
   time — the gate cannot stand in for it.
7. **Documentation that describes the changed behaviour is updated in this
   change** — an env var, a config field, a data shape, a route, a CLI flag, a
   default, a guide's description, a security claim. Not deferred to a card:
   the reference pages that mirror code are the ones that rot, and the gap
   between the code changing and the doc catching up is when they start lying.
   `references/documentation.md` has the triggers and the audience each document
   serves.
8. **The implementation has had a hindsight pass.** Looked at again as a whole
   now the problem is understood, with what it found recorded — and where a
   materially better solution turned up, either taken or put to the owner.
   "No change needed" is a valid result; not having looked is not. The procedure
   and its bounds are in `feature-work`.

   **Run it before item 1, not after.** A pivot rewrites the thing items 1, 2, 3
   and 6 were checked against, so doing it late means running all four again.
   The list is what must hold at the end, not the order to work it in.
9. **The card body records what happened** — see below.
10. **Git is in the agreed state** — whatever disposition was agreed at the start
   of the work item: left unstaged, staged, or committed under the authority
   granted then. Never pushed.

   Anything staged or committed has been through `prep-commit` first, and **a
   finding there means this item is not met.** `prep-commit` re-runs the gate,
   reconciles the index, and reviews the conventions no linter checks, so it can
   invalidate items 1, 2 and 7 after they looked settled. See `feature-work`, or
   `batch-work` where the disposition was agreed per card up front.
11. **The card is in `Done`.**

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

- Re-read the cards together, looking for shared pieces: a schema field, a wire
  type, a component prop, key space. Did two cards each make a reasonable
  assumption about one, which is now inconsistent because both shipped?
  Ticket-by-ticket work cannot catch this, because each card was verified before
  its dependents existed.
- Re-run the gate once across the whole set.
- Re-run the visual pass across the whole set, against the real configuration
  rather than a throwaway one. A feature can work perfectly and still not fit
  the layout it has to live in.

## Definition of *not* done

Worth naming, because each of these has been mistaken for done:

- The gate passes but nothing was looked at, on a change that draws something.
- Each step passed, but never together.
- The acceptance criteria were read as a checklist of tasks and ticked off.
- The work is finished and the card body still only describes the plan.
- A gap was found during the closing pass and left, because the individual
  items technically said done.
- A question the card left open got answered during the build, and the answer
  never made it back into the body.
- The implementation started working and was never looked at again.

## What this is not

It doesn't scope work (`feature-definition`), build it (`feature-work`), write
cards to the board (`project-board`), or define the commands it refers to —
those come from `.claude/sdlc.md`.
