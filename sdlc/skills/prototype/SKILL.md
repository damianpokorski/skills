---
name: prototype
description: Takes an idea from "what if we" to working draft code in one pass, with no board card and nothing committed. Use when something needs trying rather than specifying ("prototype X", "quick mock-up of Y", "rough draft of Z", "can you try") or when a scoping question's honest answer is "I would have to see it". Ends by discarding, promoting to a card, or parking.
---

# Prototype

Gets from "what if we" to something you can look at, without a card and without
a commit. It is the sanctioned version of the shortcut people otherwise take
off-process, leaving a dirty tree for reasons nobody recorded.

The profile (`.claude/sdlc.md`, imported by CLAUDE.md) supplies the gate, the render command, the **Targets**.
Commit authority is irrelevant here.

**A prototype is allowed to have open questions, because answering them is what
it is for.** The readiness contract does not apply and neither does the full
definition of done.

### Prototype or spike card?

`card-contract` holds the test: **any one of its three conditions makes it a
spike card** (the unknown blocks scoped work, the answer has to be visible on
the board, someone else may pick it up). A prototype is for the remaining case.
On a solo project the deciding condition is usually whether something is
blocked. If you find yourself wanting both, it was a spike.

## Nothing is committed, and that is the risk

**Nothing is ever staged, committed, branched, pushed or written to the board.**
The downside is the same trap `batch-work` names: prototype code sits in the
working tree and a later blanket `git add` sweeps it into somebody's real
commit. The guard denies the blanket forms; three things are still yours:

- **Say the tree will be dirty, before starting.** One sentence.
- **List every path you touched, at the end.** Not a summary: the paths, so a
  `git restore` is one copy-paste away. The most useful thing this skill
  outputs.
- **Say so again if you hand off to `prep-commit`** for unrelated work; it reads
  `.scratch/` and flags the paths, but tell it anyway.

## Step 1: ground it, briefly

`feature-definition`'s Step 1, compressed: the nearest existing implementation
(a prototype built against an imagined current state measures nothing), the
decision log for IDs this touches (it may test a settled decision; it may not
silently contradict one), and the board, briefly. Skip the deliberate-gaps
check and the findings handling.

## Step 2: shape it in one round

One round, not the frontier; here the prototype *is* how the tree gets
explored. Ask, with a recommendation each, grounded in what you read:

- **What question does this answer?** No question means this is a feature and
  wants a card.
- **What does "enough" look like?** A single screen, path or number.
- **What is deliberately fake?** Hardcoded data, a stubbed call, one device.

"I do not know yet" is a legitimate answer and goes in the entry as an open
question.

## Step 3: write the scratch entry first

**Before any code.** `.scratch/<slug>.md`, from `templates/scratch-entry.md`.
The ordering is the point: the write-up is what makes this a prototype rather
than unexplained changes. `.scratch/` is gitignored, which is what keeps it
legal under [`repo-structure.md`](../../references/repo-structure.md); check
`git check-ignore -q .scratch` before writing and add the entry if missing.

## Step 4: build the draft

`feature-work`'s discipline, minus most of it. What survives: build to the
question and not past it; verify the integration before building on it; fake
things loudly (a comment at the value, a line under `Fake`); append paths to the
entry as you touch them. What does not apply: dependency ordering, layering,
the todo list, moving a card, documentation.

## Step 5: check what you actually checked

Two things hold, and nothing else:

1. **Types and lint pass**: `sdlc gate --fast`, or the profile's `Types` and
   `Lint` where the gate is one composite command. A pre-existing test the
   prototype broke is a finding; a prototype having none of its own is not.
2. **Anything that draws has been looked at**, via `visual-review`, narrowed to
   one target and one theme and saying so. For a mock-up this is the entire
   deliverable.

Fill `Checked` honestly, gaps included: "types: pass. lint: pass. rendered at
phone only, light theme. no tests. error paths untouched." A prototype that
overstates its coverage gets built on.

## Step 6: end it deliberately

**A prototype that is not ended is just a dirty tree.** Pick one, say which,
record it under `Ended as`:

- **Discard.** Write `What happened`, report the paths, say the changes should
  be reverted. Do not revert them yourself unless asked. The answer is the
  deliverable, and a discarded prototype that settled a question was a success.
- **Promote.** Hand off to `feature-definition` with the entry: the question and
  its answer, what turned out true, what the premise got wrong, every open
  question now closed. **The code does not promote with it.** It skipped tests,
  criteria, the hindsight pass and every compatibility question, so the card
  earns its own gate; keep the draft as a reference. Say this out loud, because
  "it already works" is the pressure that ships a prototype.
- **Park.** Keep the entry, say what would unblock it, report the paths. **A
  parked prototype is invisible**: an ignored directory with no board entry. If
  it genuinely needs to come back, that is a card.

## What this is not

It doesn't scope work for someone else to build (`feature-definition`), build
a ready card (`feature-work`), work several cards (`batch-work`), or prepare a
commit (`prep-commit`). It is not a way to ship without a card: the promote exit
exists so that path is explicit rather than gradual. It never stages, commits,
branches, pushes or writes to the board, does not update documentation, and
does not leave the tree without telling you exactly what is in it.
