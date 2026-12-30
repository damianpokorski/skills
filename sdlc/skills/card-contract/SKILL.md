---
name: card-contract
description: The card template, the definition of ready and the definition of done. Use when writing a card body or acceptance criteria, when deciding whether a card is ready to pick up or actually finished, or when asked what ready or done means here. Read by feature-definition at handover and by feature-work and batch-work at start and close.
---

# Card contract

One contract, read from both ends. `feature-definition` writes a card against
the template and hands it over against the **definition of ready**;
`feature-work` closes it against the **definition of done**. If the two ever
disagree about what a section means, this file is what they are disagreeing
with.

**A ready card is workable without a single follow-up question.** Anything a
builder has to ask is something scoping failed to settle, and mid-build it gets
answered with less context.

Cards are **draft issues on a private board**, not repo issues: on a public repo
anything opened there is world-readable, and card bodies carry candid notes. A
draft has no number, so `Fixes #12` is unavailable; name the card in the commit
body. Where the profile says `Project number: none`, the card is still the unit
and is written to the reply in full; everything here applies except the two
board writes at the close (recording the body on the board, moving it to
`Done`), and you say that no board exists.

## The mechanical half is a command

`sdlc card lint <file> --ready --title '<title>'` for a body in a file, or
`sdlc card lint --item <PVTI_> --ready` for a card on the board (the title
carries the `[Trivial]` prefix, so the tool needs it). It applies every rule
below that a tool can, prints what it checked, and reads the repo's own card
template where one overrides the plugin's. Run it before saying a card is ready
and before saying one is done. What it cannot check is marked *judgment*.

## The template

`templates/card.md` is the body; `templates/spike-card.md` is for a card whose
deliverable is an answer, `templates/trivial-card.md` for the trivial track.
Front matter is a block of `**Label:** value` lines; everything else is prose
under its own heading. Omit a section rather than writing "N/A". The sections
after the template's close marker (`Shipped as`, `Settled during the build`,
`Found while building`, `Verified by`) are appended at close and are not part
of the handover; the lint ignores their placeholders until then.

**Surface** is where the change lands, and nothing else, because `batch-work`
matches cards to a subject on it. **Visual** is the visual class, required even
when `none`; `changed existing` is its own class because a restyle inherits
every contrast pair the old surface had, and a new **state** is the expensive
class because it multiplies by themes, targets, focus, hover and disabled.
**Data** names what changes and whether the change is additive, structural or
breaking; that class prices the work, and a structural or breaking migration is itself an
acceptance criterion whose check covers the five things the template lists.
**Open questions** is cheap to write and expensive to skip, and must be empty
at handover. A title takes the profile's prefix and stays under about 90
characters, because the board column is single-line.

**Out of scope** is what makes scope creep visible: a drift against a written
list is easy to spot, a drift against a general sense of the work is not. Write
what was confirmed, not what you assume. *Judgment*: the lint sees the section,
not the confirmation. `Options considered` is one labelled sentence each,
`Decided:`, `Rejected:`, `Risk:`, never paragraphs, because it stays in the
body permanently.

**Acceptance criteria** are observable statements, not tasks: "per-app mute
works from the audio screen" is observable, "add a mute handler" is a task that
belongs in a session todo list. Each is numbered `AC1`, `AC2` in bold with a
colon (so a commit body or review comment cites `AC3` instead of quoting), is
binary, and is independently checkable. A criterion about a quality follows one
pattern, metric, threshold, condition, measurement method; the template carries
four worked examples. Where `Visual` is anything but `none`, at least one
criterion states a measurable accessibility property
([`targets.md`](../../references/targets.md) has the numbers; 2.4.13 is the only
quantified focus requirement). Where the grilling produced an observability,
security or rollback answer, that answer becomes a criterion or an explicit
`Out of scope` line; an answer with no destination is unverifiable at close.

## The definition of ready

All of these hold. Lint-checked unless marked *judgment*:

1. **`Open questions` is empty or absent.** The item the rest mostly reduces to.
2. **Nothing in the card is undesigned.** *Judgment.* A card whose title implies
   a design nobody has drawn is the most expensive kind of not-ready.
3. **Every criterion is numbered, binary and independently checkable**, and none
   needs a decision to be *interpreted*. Numbering is lint; binary and
   independent are *judgment*. The measurable-accessibility criterion is a lint
   warning, not an error, so look for it.
4. **`Out of scope` is written** (lint) **and was confirmed rather than
   assumed** (*judgment*).
5. **`Data` is answered, including when `none`**, with a migration criterion
   where structural or breaking.
6. **Every cited decision ID resolves** (lint) **and none is about to be
   amended** (*judgment*).
7. **Dependencies are named and consistent**, and nothing depends on a card not
   yet written. *Judgment.*
8. **No placeholder survives.** `TBD`, "decide during the build", "as
   appropriate", "a sensible default", "or similar": each is a decision moved
   onto the builder. The lint catches the phrases; *judgment* catches the rest.
9. **It is in a column that means ready.** *Judgment.*

**A `[Trivial]` card is exempt from items 3, 4 and 5**: the numbered criteria,
the out-of-scope list and the data answer. The prefix is the engineer's to
grant.

**When something genuinely cannot be settled**, never hand the card over with
the question attached. **Make it a spike** (`templates/spike-card.md`, whose
`AC1` is the answer) when any one of these holds: the unknown blocks scoped
work, the answer has to be visible on the board, or someone else may pick it
up. Only where none holds does the `prototype` skill answer it with no card at
all; `prototype` cites this test rather than restating it. Or **park it** out of
the ready column with the blocker named; `feature-definition` reads the parked
columns.

**When a card turns out not to be ready mid-build**, the fix is a scoping pass,
not an improvised answer: stop, say which item failed, route it back through
`feature-definition`. Answering it yourself is invisible afterwards.

## The definition of done

All of these hold. Not most.

1. **The gate passes**: `sdlc gate`, the profile's `Check (full)` over the whole
   change together, recorded against the tree so the close and `prep-commit`
   share one result. Not the fast variant. Where the profile names checks the
   gate does not cover (`Gate covers`, `E2E`, `Visual regression`), run those
   too or say which you did not. **Where the change touches the build, a script
   or generated output, run `sdlc clean-verify`**: a local pass on a machine
   that accumulated state says nothing about a fresh checkout.
2. **Every criterion is observably true, checked by a method the claim
   deserves**, reported by number in `Verified by` in the template's shape
   (method, red before, green after). A behavioural criterion names a check
   that was observed failing without the change, or, where the surface is new,
   a mutation that turned it red. **Where any behavioural check was written or
   rewritten while working this card, the `verifier` agent re-verifies it**
   from the card body, the diff and the gate command alone, and its verdict is
   the one recorded ([`verification.md`](../../references/verification.md)).
   New or changed behaviour gets a test, and the criterion says which one.
3. **Nothing from `Out of scope` crept back in, and nothing that worked before
   is broken.** Re-read the list against the diff; say what you re-ran. **Where
   the change renames or removes an env var, a config key, a route, a CLI flag
   or a default, state the compatibility call**: dual-read, a deprecation
   window, or breaking with a release note.
4. **Anything that came up during the build is settled and written into the
   card body**, not left in the session.
5. **Anything with a visual surface has been looked at**, via `visual-review`.
   A gate cannot see a correct program drawing the wrong picture.
6. **Documentation that describes the changed behaviour is updated in this
   change.** [`documentation.md`](../../references/documentation.md) has the
   triggers.
7. **The implementation has had a hindsight pass**, recorded; "no change" is a
   valid result, not having looked is not. **Run it before item 1**, because a
   pivot rewrites what items 1, 2 and 5 were checked against. The procedure is
   in `feature-work`.
8. **The card body records what happened**: the four closing sections, appended
   (`sdlc board body put --append`). `Verified by` is the handoff, not
   bookkeeping: the engineer needs to know which criteria were executed, which
   were read for, which were grepped, and what was deliberately not checked.
9. **Git is in the agreed state**: unstaged, staged, or committed under the
   authority granted at the start. Anything staged or committed has been
   through `prep-commit`, and **a finding there means this item is not met**.
10. **The card is in `Done`**, which means drafted, checked and handed back, not
    shipped. CI runs on the push the engineer makes.

A settled decision that surfaced goes to the log (`decision-log`); work that
isn't this card's becomes its own card.

### The trivial track

A card with no criteria and no `Out of scope`, from `templates/trivial-card.md`,
is done when **`sdlc gate` passes fresh**, **`prep-commit` has run** where
anything is staged or committed and found nothing, and **one line under
`Shipped as` says what changed**. Everything else is waived except
documentation, which item 6 already conditions on something documenting the
behaviour. The engineer grants the prefix; a trivial card that turns out to
need a decision drops it and owes the full list. The track is not available
where `Visual` is anything but `none` (a one-line copy fix is a layout change,
and overflow lives between 320 and 390) or where the change touches a default,
a config key, an env var, a flag or a route (the compatibility question, which
having no criteria makes dangerous rather than cheap).

### A fix is a card, not a track

A defect, including one found by the engineer's CI after a push, is a normal
card whose `AC1` is the reproduction, met by a check that failed before the fix.
`feature-definition` collapses its rounds to one for a fix with a clear
reproduction; nothing else is waived, because a fix touches exactly the things
the trivial track excludes.

## Closing several cards together

Each one passing alone does not mean the joins work; every card was verified
before its dependents existed. Before calling the group done: re-read the cards
together for a shared piece (a schema field, a wire type, a component prop, a
key space) that two cards each made a reasonable and now inconsistent
assumption about; run `sdlc gate` once across the set; re-run the visual pass
against the real configuration; run the hindsight pass across the set, where
several cards that each solved a similar problem separately usually want one
helper none of them owned. `batch-work` runs this as its Phase 5.

## Definition of *not* done

Each satisfies every item above and is still wrong: each step passed, but never
together; the criteria were read as a checklist of tasks and ticked off; a gap
found during the closing pass was left because the individual items technically
said done.

## What this is not

It doesn't scope work (`feature-definition`), build it (`feature-work`), write
cards to the board (`project-board`), or define the commands it refers to;
those come from `.claude/sdlc.md`.
