---
name: batch-work
description: Works a related subset of the backlog hands-off: selects the cards, front-runs every decision in one round, builds them without interruption. Use when work is scoped by subject rather than by card ("everything related to the X screen", "clear the accessibility cards", "pick up the audio tasks") or when several named cards go in one run. Wraps feature-work.
---

# Batch work

Works a subject-shaped slice of the backlog with the questions asked once, at
the start, instead of every twenty minutes.

**The front-running is the whole skill.** Building several cards is just
`feature-work` in a loop; what makes a batch workable hands-off is that every
decision which *would* have interrupted it has been settled before the first
file changes. A batch that stops to ask on card three was not front-run
properly, and the fix is a better Phase 2, not a judgment call made alone.

The profile supplies the coordinates. Per-card execution is `feature-work`'s and is
not restated here.

## Phase 1: select the cards

If cards were named, use exactly those and skip to the dependency check.
Otherwise the subject is a description, and the cards have to be found:

1. **Read the board with bodies**: `sdlc board items --grep <subject>` matches
   the title, the `Surface` field and the body, because a title is kept short
   for the board column and the subject is often only in the body.
2. **Include the parked columns**, and say which cards were parked so they are
   un-parked explicitly.
3. **Exclude `Done`, but read them**: a `Done` card covering part of the subject
   means some of this is a change to shipped behaviour.

Then the dependency check in both directions: a selected card depending on an
unselected one (pull it in or drop the dependent), and an unselected card this
batch would break.

**Present the set and get it confirmed**, always. Say what you excluded and
why; a card you decided was out of scope is the one the owner most wants to
see.

## Phase 2: front-run every decision

Gather all of it first, then ask in as few rounds as possible. This is
deliberately the opposite of `feature-definition`'s rounds: there, each answer
reshapes what is askable; here the cards are already scoped, so every question
is enumerable up front, and a second round is a sign Phase 2 was shallow.

**This phase is for the set.** A question that belongs to one card is a
readiness failure: exclude that card or route it to `feature-definition`. What
no single card could settle is how they interact. Walk every card and collect:

- **Readiness per card**: `sdlc card lint --ready`, then the judgment items in
  `card-contract`. A card with an open question does not enter the run. A
  `[Trivial]` prefix exempts the criteria, the out-of-scope list and the data
  answer, and shortens that card's close.
- **Decision-log conflicts**, every cited ID. Found now it is an amendment
  (`decision-log`); found on card four it is a halt.
- **Contradictions between cards**: `Out of scope` lists that disagree,
  `In scope` that overlaps.
- **Shared-surface collisions**: the same schema field, wire type, component,
  route or fixed resource. Catching this before building beats the closing
  pass.
- **Anything undesigned that only shows up across cards.** The seam between two
  fully designed cards is nobody's card.
- **Build order**, where dependencies don't imply it.
- **Cards that don't belong**: too large, or needing a real scoping pass.

Then ask, `AskUserQuestion`, grouped, with the trade-off in the question.

**The exclusion rule:** a question that cannot be answered up front excludes its
card from the hands-off run. It does not stall the batch and it is not answered
unilaterally later. Six that run clean plus two set aside beats eight that stop
twice.

## Phase 3: agree the commit disposition, per card

Part of the same round. **Authority comes from the profile**, as `feature-work`
Step 0, asked once for the batch. Under `read-only`, committing is not on
offer. Then per card:

| Disposition | What happens |
| --- | --- |
| **Unstaged** | Work lands in the working tree; nothing touched in git. The default |
| **Staged** | `git add` of exactly that card's paths, left uncommitted |
| **Committed** | Its own commit, through `prep-commit`. Never pushed |

Offer "the same for all" first. **Say what each costs**: *staged* and
*committed* both run `prep-commit`, which shows its plan before acting, so each
such card is one review round. Uniform *unstaged* is the only fully hands-off
option, which is why it is the default.

**Mixing dispositions has one trap.** A card marked *staged* leaves work in the
index, and the next *committed* card sweeps it into its own commit unless that
commit names explicit paths. The git guard denies `git add -A`, `git add .` and
`git commit -a`; also check the index before each commit and stop if it holds
paths outside the current card, and prefer running the committed cards before
the staged ones.

## Phase 4: work the cards

Per card, this is `feature-work`: its before-starting checks, build discipline,
done criteria and recording. Two differences:

- **Skip the Step 0 question.** Settled in Phase 3.
- **Do not skip readiness.** Phase 4 rewrites the tree card by card, so the
  dependency that "landed differently than its card said" is usually a card
  from this batch. For any card whose `Surface` or dependencies overlap one
  already landed, re-read its premise against the current tree and say in one
  line whether it still holds.

A *committed* card goes through `prep-commit` like any commit; a finding means
that card is not done, so fix it before moving on rather than carrying it into
the next card's diff. A *staged* card gets the same review minus the commit,
with the drafted message left in the report. Report progress as cards land:
hands-off means not being asked things, not being left wondering.

**Halt anyway when:** a decision-log conflict Phase 2 missed appears; a card's
premise turns out false; real scope appears outside every card's boundary; the
gate fails for a reason that isn't this card's; or a git operation beyond the
agreed disposition would be needed. A halt is not a failure: say what stopped
it, what landed, what remains.

## Phase 5: close the batch

Run "Closing several cards together" in `card-contract` every time, including
the hindsight pass across the set; a pivot spanning several cards is the
owner's call. Confirm no card's `Out of scope` crept back in across the
combined diff. **Check each card by a method its claims deserve**: a single
grep over everything is the cheapest check and the one most likely to pass
while the claim fails ([`verification.md`](../../references/verification.md)).

Report in the shape of `templates/closing-report.md`: one block per card, one
for the group pass, what was excluded in Phase 2 and why, what halted, what
became its own card.

## What this is not

It doesn't decide what to build (`feature-definition`), doesn't do the board
mechanics (`project-board`), and doesn't define ready or done
(`card-contract`). It wraps `feature-work` rather than replacing it, never
pushes, and never works a card whose open questions it answered on its own.
