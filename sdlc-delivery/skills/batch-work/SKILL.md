---
name: batch-work
description: Works a related subset of the backlog hands-off — selects the cards, front-runs every decision they need in one round up front, then builds them without further interruption. Use when work is scoped by subject rather than by card: "let's work on everything related to the X screen", "work through the backlog for Y", "pick up the audio tasks", "clear the accessibility cards" — or when several named cards should be worked in one go. Asks per card whether its work is left unstaged, staged, or committed as its own commit; never pushes. Wraps feature-work rather than replacing it.
---

# Batch work

Works a subject-shaped slice of the backlog with the questions asked once, at
the start, instead of interrupting every twenty minutes.

**The front-running is the whole skill.** Building several cards is just
`feature-work` in a loop; what makes a batch workable hands-off is that every
decision which *would* have interrupted it has been identified and settled
before the first file changes. A batch that stops to ask on card three was not
front-run properly — and the fix is a better Phase 2, not a judgment call made
alone.

Read `.claude/sdlc.md` first, as `feature-work` does. Per-card execution is
`feature-work`'s, not restated here.

## Phase 1 — Select the cards

If cards were named explicitly, use exactly those and skip to the dependency
check.

Otherwise the subject is a description — a screen, an area, a theme — and the
cards have to be found:

1. **Read the board with field values**, not just titles. Titles are truncated
   at ~90 characters and the subject is often only in the body.
2. **Match on more than the title.** A card belongs to "the X screen" if its
   title, its `Surface` front-matter, or its body says so. Searching titles
   alone reliably misses the ones that matter most, because the thoroughly
   scoped cards put the detail in the body.
3. **Include the parked columns.** A deferred card in scope for this subject is
   exactly the thing worth surfacing now — but say it was parked, and get it
   un-parked explicitly rather than silently folding it in.
4. **Exclude `Done`**, but read them: a `Done` card covering part of the subject
   means some of this is a change to shipped behaviour, not new work.

Then the dependency check, in both directions:

- **Does a selected card depend on an unselected one?** Either pull it in or
  drop the dependent — don't build against a dependency that doesn't exist yet.
- **Does an unselected card depend on a selected one** in a way this batch would
  break? Worth knowing before, not after.

**Present the set and get it confirmed.** Always, even when selection seemed
obvious. The cost of a wrong selection is multiplied by every card in the
batch, and this is the cheapest moment to catch it. Say what you excluded and
why — a card you decided was out of scope is the one the owner most wants to
see.

## Phase 2 — Front-run every decision

Gather all of it first, then ask in as few rounds as possible. Do not start
asking while still gathering: a question asked early often turns out to be
answered by a later card, and asking it anyway spends the attention this skill
exists to conserve.

**This is deliberately the opposite of `feature-definition`'s rounds, and the
difference is the input.** There, one unscoped idea is being explored and each
answer reshapes what is even askable, so rounds are the only way to avoid
guessing. Here the cards are already scoped, so every question is enumerable
from the bodies up front — and a second round is a sign Phase 2 was done
shallowly, not a sign the work is deep.

**What this phase is actually for is the *set*.** Each card passed the
definition of ready on its own, so a question that belongs to one card is a
readiness failure, not batch work: exclude that card or route it back to
`feature-definition`, rather than answering it here. What no individual card
could have settled is how they interact — and that is the list below.

Walk every selected card and collect:

- **Readiness, per card**, against the definition of ready in
  `card-contract`. This is a gate rather than a gathering step: a card with
  an open question, a placeholder or something undesigned does not enter the
  hands-off run. Say which cards were excluded and why.
- **Decision-log conflicts.** Every ID each card cites, checked. A conflict
  found now is an amendment (`decision-log`); found on card four it is a halt.
- **Contradictions between cards.** Two cards whose `Out of scope` lists
  disagree, or whose `In scope` overlaps. One of them is wrong and it is
  cheaper to find out now.
- **Shared-surface collisions.** Cards touching the same schema field, wire
  type, component, route or fixed resource. This is the defect class the
  batch-closing pass exists to catch — but catching it *before* building is
  strictly better than catching it after, and reading the cards together is
  usually enough.
- **Anything undesigned that only shows up across cards.** Two cards can each
  be fully designed and still leave the seam between them undrawn. That seam is
  nobody's card, which is why it survives a per-card readiness check.
- **Build order**, where it isn't implied by dependencies. Ask rather than
  guess if two orderings produce materially different work.
- **Cards that don't belong in the batch.** Too large, or needing a real
  scoping pass. Say so and route them to `feature-definition` rather than
  improvising scope mid-batch.

Then ask — `AskUserQuestion`, grouped, with the trade-off in the question.

### The exclusion rule

**A question that cannot be answered up front excludes its card from the
hands-off run.** It does not stall the batch and it is not answered unilaterally
later.

This is what makes "hands-off" true rather than aspirational. Say which cards
were excluded and why, work the rest, and come back to the excluded ones
interactively afterwards. A batch of six that runs clean plus two set aside is a
better outcome than eight that stop twice.

## Phase 3 — Agree the commit disposition, per card

Part of the same front-running round. First the authority, then the disposition.

**Authority comes from the profile**, exactly as `feature-work`'s Step 0 — asked
once for the whole batch rather than per card. Where `Commit authority` is
`read-only`, committing is not on offer and the only choices are the first two
below.

Then, for each card, one of:

| Disposition | What happens |
| --- | --- |
| **Unstaged** | Work lands in the working tree, nothing touched in git. The default |
| **Staged** | `git add` of exactly that card's paths, left uncommitted for review |
| **Committed** | Its own commit, message per `prep-commit`. **Never pushed** |

Offer "the same for all" as the first option — it usually is, and asking eight
times for the same answer is the friction this skill removes. Then let
individual cards differ.

### Mixing dispositions has one real trap

**A card marked *staged* leaves work in the index. The next card marked
*committed* will sweep it into its own commit** unless that commit names
explicit paths. The result is one commit containing two cards' work, with a
message describing one of them — and it is only obvious afterwards.

Three rules, all of which apply:

- **Every commit names explicit paths.** Never `git add -A`, never `git add .`,
  never a bare `git commit -a`. `prep-commit` says this already; in a mixed
  batch it is load-bearing rather than good practice.
- **Check the index before each commit.** If it holds paths outside the current
  card, stop and say so rather than committing around it.
- **Prefer running the committed cards before the staged ones** where ordering
  is otherwise free. It removes the trap rather than navigating it.

A batch that is uniformly *committed* or uniformly *unstaged* has none of this
to worry about, which is a reason to prefer uniformity when the owner has no
preference.

## Phase 4 — Work the cards

Per card, this is `feature-work` — its before-starting checks, its build
discipline, its done criteria, its recording. Two deliberate differences:

- **Skip the Step 0 authority question and the per-card readiness gate.** Both
  were settled in Phases 2 and 3. Re-running them is the interruption this skill
  removes.
- **Apply the agreed disposition** when the card is done, then move on without
  waiting.

**A card dispositioned *committed* goes through `prep-commit` like any other
commit** — `feature-work`'s "Committing" sequence applies unchanged, and the
skill actually runs rather than being recalled. Front-running settled *what* to
build and *where the work lands*; it did not pre-approve a commit nobody has
reviewed the diff of.

This matters more in a batch than in a single card, for two reasons:

- **`prep-commit` reconciles the index**, which is exactly the check that
  catches the staged/committed trap above before it produces a wrong commit
  rather than after.
- **A finding means that card is not done** — so fix it and re-check before
  moving on, rather than carrying a known problem into the next card where it
  becomes someone else's diff. A batch that defers findings to the end produces
  a pile of commits each needing amendment, and amending is off limits.

A card dispositioned *staged* gets the same review minus the commit: run
`prep-commit`, act on findings, stage exactly that card's paths, and leave the
drafted message in the report so it can be committed without re-deriving it.

Everything else holds unchanged — the card moves to `In progress`, the gate runs
fresh, anything that draws gets looked at (`visual-review`), the body records
what happened, the card moves to `Done`.

Report progress as cards land, briefly. Hands-off means not being *asked*
things, not being left wondering what happened.

### When to halt anyway

Hands-off is not unconditional. Stop and ask when:

- **A decision-log conflict appears that Phase 2 missed.** Don't improvise past
  a settled decision, in a batch or out of one.
- **A card's premise turns out to be false** — the thing it describes doesn't
  work the way it assumed. Its scope is now unknown, which is not a hands-off
  state.
- **Real scope appears outside every card's boundary.** Amend a card body and
  continue only if it is genuinely within what was agreed; otherwise ask.
- **The gate fails for a reason that isn't this card's.** A pre-existing
  failure, or an earlier card's. Don't build on top of a red gate.
- **A git operation beyond the agreed disposition would be needed** — a branch,
  an unstage, anything touching a remote. The disposition is the whole mandate.

A halt is not a failure of the batch. Say what stopped it, what landed cleanly
so far, and what the remaining cards are.

## Phase 5 — Close the batch

**Run the group pass every time.** Each card passing on its own does not cover
it: every card was verified before its dependents existed, so card-by-card work
cannot catch a seam defect. The procedure is in `card-contract`. In
short:

- Re-read the cards together for shared assumptions now inconsistent.
- Re-run the gate once over everything.
- Re-run the visual pass across the whole set, against the **real**
  configuration rather than a throwaway one. A feature can work perfectly and
  still not fit the layout it has to live in.
- Confirm no card's `Out of scope` crept back in across the combined diff.
- **Run the hindsight pass across the set, not only per card.** A batch is where
  the shared shape is most visible: several cards that each solved a similar
  problem separately usually want one helper that none of them owned, and no
  single card's own pass can see that. `feature-work` has the procedure and the
  bounds — including that a pivot spanning several cards is the owner's call.

**Check each card by a method its claims deserve.** Across a batch the
temptation is a single grep over everything, which is the cheapest check and the
one most likely to pass while the claim fails. Grep verifies tokens; reading
verifies language; and the file set searched must be the file set the criterion
names. See `sdlc-core`'s `references/verification.md`.

Then report: what landed, in what git state, what was excluded in Phase 2 and
why, what halted, and anything found in the group pass that became its own card.
If commits were made, list them with their hashes.

## What this is not

It doesn't decide what to build (`feature-definition`), doesn't do the board
mechanics (`project-board`), and doesn't define ready or done
(`card-contract`).

It does not replace `feature-work` either — it wraps it, and `feature-work`
stays the right skill for a single card.

It never pushes, never opens a PR, and never works a card whose open questions
it answered on its own.
