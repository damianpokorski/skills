# Why feature-work is shaped this way

Loaded on demand. The skill body says what to do; this says why, for the reader
who wants to argue with it.

## Why the authority question is asked first

Ask at initialisation, while the answer is still cheap. Asked later, once the
work looks finished or after the first file is written, the alternative is work
already done in a state the owner didn't want. The git guard enforces the hard
boundary (push, PR, tag, release) under every answer, so the question is only
about the local commit.

## Why a red fast gate stops the build

Building on a red gate means discovering at the close that done item 1 cannot
be met, and the two moves left are both bad: abandon an hour of correct work, or
fix an unrelated failure inside this card's diff, which is how a repo ends up
running two formatters because a tooling fix rode along with a feature.

## Why readiness failures go back to scoping

A ready card is workable without a follow-up question. Answering one mid-build
moves a scoping decision into the build, where it gets made with less context
and no owner, and afterwards the card looks like it was always that way. If
this keeps happening, the thing to fix is the scoping pass, not each card.

## Why the hindsight pass, and why pivoting is allowed

The first version is written while still discovering the problem. By the time
it works you know things that would have changed how you started, and that
knowledge is normally thrown away.

What hindsight reveals is not style and nothing a linter would catch:

- The abstraction whose shape you now know: three near-identical branches
  usually differ by one parameter, visible only once all three exist.
- Scaffolding that outlived its purpose: a defensive branch for an impossible
  case, a shim for a problem later solved properly, a flag with one caller.
- The thing you worked around: a workaround for an imagined constraint is the
  cheapest thing to delete.
- A premise the card assumed that turned out false, worth recording whether or
  not the code changes.
- The seam found late: a test against the wrong seam is worse than the one you
  would write now.
- Duplication this change introduced, and names chosen before understanding.

Working code is not a reason to keep a worse design. It only feels like one
because the cost of the rewrite is visible and the cost of the design is not.
The bounds exist because this is also how a card never closes: the default
outcome is "no change" and that is a pass; `Out of scope` and the criteria do
not move; a day's rewrite for a marginally nicer shape is gold-plating; a large
pivot is the owner's call; a rewrite resets every check.

## Why a pivot that moved a seam needs an isolated verifier

Implementation and oracle moved together, in one pass, by one agent. The new
tests pass because they were written against the new shape, and a behaviour the
old tests pinned and the new ones do not is invisible from inside the session.
A fresh agent with only the card body, the diff and the gate command cannot
inherit that belief.

## Why prep-commit runs before the commit, not after

It re-runs the gate (or reuses the recorded pass), reconciles the index against
the working tree, reads the diff for the conventions no linter checks, and says
which type cuts a release. Any of those can find something, and a finding means
the card is not done however finished it looked. Committing around a finding
and filing the fix as a follow-up is the loop this order exists to close.

## Why documentation is read before the build, not after

What is documented is what users were promised; a change that contradicts it is
a breaking change whether or not the code thinks so. And knowing which pages
exist before the build is far cheaper than discovering them at the end, when
the update is owed.
