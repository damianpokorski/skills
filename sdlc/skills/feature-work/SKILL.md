---
name: feature-work
description: Builds one board card through to done: commit authority first, the build, the checks, the card body, the move to Done. Use when a card exists and work starts or closes ("pick up the next ticket", "work the X card", "is X done?"), and for work without a card ("X is broken", "fix the typo", "CI failed on my push"), where feature-definition writes one first.
---

# Feature work

The process around building a card from the board. The card is the unit, the
profile's gate is the gate, and the card body is the history. There is no
progress log file to append to.

The profile (`.claude/sdlc.md`, imported by CLAUDE.md) supplies the gate, the
board's columns, whether there is an `In progress` column, the render command,
and **Commit authority**.

**This skill assumes a ready card.** Everything a build needs to decide was
settled by `feature-definition` and recorded in the body, so the only question
asked here is Step 0's. Anything else you find yourself needing to ask is a
readiness failure.

**It ends with a draft handed back to an engineer.** The work stops at a local
commit at the furthest, and `Done` means drafted, checked and handed over, not
shipped. CI runs on the push the engineer makes. The closing report is written
for a reader who will review the diff rather than take it on trust.

## Step 0: establish commit authority

Ask once, at the start, before touching anything. If the profile says
`read-only`, there is no question: say you will leave the tree untouched. If it
says `ask-per-item`, ask with `AskUserQuestion`:

> This card will produce commits. Should I commit on your behalf as the work
> lands, or leave the tree for you?

If yes, for this work item only: `git add` and `git commit` on the current
branch, every commit through `prep-commit`, at real boundaries, one concern
each, hashes reported. Authority does not carry over; the next card asks again.

**Never, regardless of the answer:** anything the `sdlc` git guard denies:
push, PR, repo issue, tag, release, history rewrite, blanket staging. If the
hook denies a step, hand that step to the owner rather than trying a variant.

## Before starting the build

1. **`sdlc gate --fast`.** If it is already red, stop and report; a pre-existing
   failure is not this card's, and fixing it inside this card's diff is how a
   repo ends up carrying unrelated changes.
2. **Read the card body in full, including `Out of scope`** and every decision
   ID it cites. Those are settled; if the direction conflicts with one, stop and
   ask (`decision-log`).
3. **Confirm `Data` still holds.** A structural or breaking migration is part of
   this card. Look at the existing data it has to survive before writing the
   transform. Where it says `none`, check the build hasn't quietly made that
   false.
4. **`sdlc card lint --item <PVTI_> --ready`, then the judgment items** of the
   definition of ready in `card-contract`. A `[Trivial]` prefix exempts items 3,
   4 and 5 and switches the close to the trivial track. **If anything fails,
   stop and route it back to `feature-definition`**; answering it here moves a
   scoping decision into the build. The one exception: the owner is present and
   the answer is one sentence, which you write into the body before building.
5. **Scan the board** for a card this depends on or conflicts with, including
   the parked columns.
6. **Read the documentation that already describes this area.** What is
   documented is what users were promised, and you will update it before this
   card is done. [`documentation.md`](../../references/documentation.md) has the
   grep.
7. **Move the card to `In progress`** where that column exists; otherwise a
   session todo list is the in-flight record.
8. **Track steps in a todo list, not in files.** The card body plus the commit
   history is the permanent record.

## While building

- **Build to `In scope` and the criteria, not past them.** If something outside
  turns out necessary, say so and amend the body rather than quietly widening.
- **Work in dependency order**; ordering is yours unless two orderings ship
  different behaviour.
- **Something undesigned is a readiness failure found late.** Stop, don't let
  the implementation invent the design, take it back through scoping.
- **Verify an integration before building on it.** Probe the real thing first
  and keep the evidence in the card.
- **Put the logic somewhere testable.** Pure functions at every seam; inject
  signals and clocks.
- **Follow the project's own layering.** CLAUDE.md wins on conflict; flag the
  conflict rather than resolving it silently.
- **`sdlc gate --fast` as you go, `sdlc gate` once at the close.** The tool
  reports a pass already recorded on an unchanged tree rather than re-running.

## The hindsight pass

Before the closing gate, re-read the whole diff as a whole. The first version
was written while still discovering the problem; this is the one cheap moment
to spend what you now know. Look for: the abstraction whose shape three
near-identical branches now reveal, scaffolding that outlived its purpose, a
workaround for a constraint that was imagined, a premise the card got wrong, a
seam found late, duplication this change introduced, names chosen before
understanding.

**Where a materially better solution is visible, taking it is right, including
rewriting work that already passes.** Bounds: "no change" is a pass; a better
solution to the same scope, never a better scope; judge the rework against what
it earns; a large pivot is the owner's call; a rewrite resets every check; and a
pivot that moved a seam and rewrote its tests gets the `verifier` agent (below),
with the rewritten tests named in `Found while building`. The reasoning is in
[`references/why.md`](references/why.md).

## Before calling it done

Work the definition of done in `card-contract`, in its order, with
`sdlc card lint` for the mechanical half. The items most often skipped: the gate
run fresh over the whole change, the visual pass (`visual-review`), re-reading
`Out of scope` against the full diff, a check per criterion that can actually
fail, and documentation updated in this change.

**Where any behavioural check was written or rewritten while working this
card, delegate the criteria to the `verifier` agent** with the card body, the
diff and the gate command, and record its per-criterion verdict in
`Verified by`. [`verification.md`](../../references/verification.md) is why the
builder is the worst verifier of its own work.

## Committing, where authority was granted

Only when Step 0's answer was yes. **`prep-commit` is a review gate, not a
message generator, and a finding there means the card is not done.** The order:

1. Work the definition of done, everything except the git state.
2. Run `prep-commit`. Not from memory: the index reconciliation and the
   convention review only happen if the skill runs.
3. If it surfaced anything, fix it, re-run `sdlc gate`, re-check the affected
   items. Never commit a tree with a known finding.
4. Commit with explicit paths, using the command `sdlc commit-plan plan.json`
   prints from a plan of `[{"paths": [...], "subject": "...", "body": [...]}]`.
   The guard denies `git add -A`, `git add .` and `git commit -a`; it is a
   check on mistakes, and the repo's deny list and the engineer's review are
   the other two layers.
5. Report the hashes.

Moving the card and writing its body are not git operations and never dirty
the tree. Still never push.

## Recording it

Append to the card body, keeping what is there: `Shipped as`, `Settled during
the build`, `Found while building`, `Verified by`, in the template's shape
(`sdlc board body put --append`). Move the card to `Done`. A settled decision
goes to the log (`decision-log`); work that isn't this card's becomes its own
card.

## Work that arrives without a card

"X is broken", "fix the typo", "CI went red on my push": `feature-definition`
writes the card first, with the reproduction as `AC1` and its rounds collapsed
to one where the reproduction is clear. For a CI failure on the engineer's
push, read the failing job's log, reproduce with `sdlc clean-verify` (a clean
worktree is what CI saw), and the card's `AC1` is that run going green. Review
comments on a handed-back draft re-enter the same way: an amendment to the card
body, then this skill again from "Before starting the build".

## Several cards

A deliberate subset of the backlog is `batch-work`, which wraps this skill.
When cards happen to land together, run "Closing several cards together" in
`card-contract` before saying they're done.

## Finishing up

Leave the environment as you found it: no daemon, no device held, no dev server
on a port someone needs. Report in the shape of `templates/closing-report.md`.

## What this is not

It doesn't decide what to build (`feature-definition`), doesn't do the visual
pass itself (`visual-review`), doesn't do the board mechanics (`project-board`),
and doesn't tell you *how* to build any piece; that's CLAUDE.md plus the card.
It never pushes, never opens a PR, and never writes a ticket file or progress
log.
