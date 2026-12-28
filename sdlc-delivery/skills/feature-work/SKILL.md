---
name: feature-work
description: Governs building a single board card through to done — establishing commit authority before any work starts, the build, the checks, writing what happened into the card body, and moving it to Done. Use whenever work on a card starts, resumes or closes out: "let's build X", "pick up the next ticket", "is X done?". Covers the one question that must be asked at initialisation, the verification pass for anything with a visual surface, and the limits on what may be done to git. For a related subset of the backlog worked in one hands-off run, use batch-work, which wraps this. Consult this before starting board work even if the skill isn't named.
---

# Feature work

The process around building a card from the board. Lighter than a ticket system
on purpose — the card is the unit, the profile's check command is the gate, and
the card body is the history. There is no progress log file to append to.

Read `.claude/sdlc.md` first: the gate command, the board's columns, whether
there is an `In progress` column, the render command, and **Commit authority**.

**This skill assumes a ready card.** Everything a build needs to decide was
settled by `feature-definition` and recorded in the body, so the only question
asked here is Step 0's, about git. Anything else you find yourself needing to
ask is a readiness failure — see "Before starting the build".

## Step 0 — Establish commit authority

**Ask once, at the start of the work item, before touching anything.** Ask at
initialisation, while the answer is still cheap. Ask later — once the work looks
finished, or after the first file is written — and the alternative is work
already done in a state the owner didn't want.

If the profile says `read-only`, the answer is permanently no and there is no
question to ask: say that you'll leave the tree untouched and move on. If it
says `ask-per-item`, ask:

> This card will produce commits. Should I commit on your behalf as the work
> lands, or leave the tree for you?

Offer it as a real choice with `AskUserQuestion`, and record the answer for the
rest of the work item. Then:

**If commits are authorised**, for this work item only:

- `git add` and `git commit` are permitted, on the current branch.
- **Every commit goes through `prep-commit`** — the skill, run at commit time,
  not its rules recalled from memory. See "Committing" below for the sequence
  and why the order matters.
- Commit at real boundaries, one concern each — not one commit per file, and
  not everything at the end.
- Say what you committed, with the hashes, so it can be reviewed or undone.

**Never, regardless of the answer:** push, open or merge a PR, create an issue,
tag, release, force-anything, rewrite history, delete a branch, or run any
remote-touching `gh` command. Authority stops at the local commit. That
boundary is the whole point — it keeps the review gate at the push, and nothing
leaves the machine without the owner.

Authority does not carry over. The next card asks again.

## Before starting the build

1. **Read the card body in full — including `Out of scope`**, which is the part
   most easily lost between defining and building. Read every decision ID it
   cites, too. Those are settled; if the direction conflicts with one, stop and
   ask rather than improvising past it (`decision-log`).
2. **Read the card's `Data` field and confirm it still holds.** Where it names a
   structural or breaking migration, that migration is part of this card, not a
   follow-up. Look at the existing data it has to survive *before* writing the
   transform. Where the field says `none`, check the build hasn't quietly made
   that false.
3. **Check the card is ready**, against the definition of ready in
   `card-contract`. A ready card is workable with no follow-up questions,
   so this is a check, not a questioning round. **If it fails — an open
   question, a placeholder, something undesigned — stop and route it back to
   `feature-definition`.** Answering it here moves a scoping decision into the
   build, where it gets made with less context and no owner, and afterwards the
   card looks like it was always that way.

   The one narrow exception: where the owner is present and the answer is
   genuinely one sentence, take it and **write it into the card body before
   building**, so the card stops misdescribing itself. If this keeps happening,
   the thing to fix is the scoping pass, not each card as it arrives.
4. **Scan the rest of the board** for a card this depends on, or one that would
   conflict. The parked columns hold the deferred and the not-yet-scoped.
5. **Read the documentation that already describes this area.** The README's
   configuration reference, the docs-site reference pages, `docs/data-model.md`
   where storage is involved. Two reasons, and the second matters more:
   - What is documented is what users were promised. A change that contradicts
     it is a breaking change whether or not the code thinks so.
   - You will have to update it before this card is done, and knowing *which*
     pages exist now is far cheaper than discovering them at the end.

   ```bash
   grep -rn "<the field, var, route or behaviour>" README.md CONTRIBUTING.md docs/ .articles/ 2>/dev/null
   ```
6. **Move the card to `In progress`**, where the project has that column, so
   the board says what is being worked on. Where it doesn't, in-flight work is a
   session todo list instead — that is a deliberate choice at solo scale, not an
   omission.
7. If several cards are being worked in one go, do them in board order unless
   one genuinely depends on another.
8. **Track the steps in a todo list, not in files.** No ticket files, no phase
   folders, no progress log — the todo list is the in-progress tracking, and the
   card body plus the commit history is the permanent record.

## While building

- **Build to `In scope` and the acceptance criteria, not past them.** Scope creep
  is easiest
  to spot against a written boundary, which is why one exists. If something
  outside it turns out to be necessary, say so and amend the card body rather
  than quietly widening the work.
- **Work in dependency order**, and make each step independently demonstrable
  where it can be. Ordering inside a card is an implementation choice and yours
  to make; it is only a question when two orderings would ship different
  behaviour.
- **If something turns out to be undesigned, that is a readiness failure found
  late.** A ready card has nothing undesigned in it, so hitting one means the
  card's premise was wrong rather than its scope being tight. Stop there, don't
  let the implementation quietly invent the missing design, and take it back
  through scoping rather than deciding alone.
- **Verify the integration before building on it.** External surfaces surprise
  people constantly: errors printed on stdout, exit zero on failure, a read that
  never cancels, a resolver returning a valid file for the wrong thing. Probe
  the real thing first and keep the evidence in the card. Those notes are the
  most valuable thing on the board.
- **Put the logic somewhere testable.** Pure functions wherever there is a seam
  — geometry, parsing, scoring, thresholds. Where behaviour needs real signals
  or clocks, inject them.
- **Follow the project's own layering.** CLAUDE.md owns those conventions; if
  anything here ever conflicts with it, CLAUDE.md wins — flag the conflict
  rather than resolving it silently.
- Run the relevant part of the gate as you go, but don't treat a per-step pass
  as the gate itself. That happens once, over everything, below.

## The hindsight pass

**Before closing, look at the implementation again as a whole.** The first
version was written while you were still discovering the problem. By the time it
works you know things that would have changed how you started, and that
knowledge is normally thrown away — this is the one cheap moment to spend it.

Do it once the thing works and *before* the closing gate, so the gate runs over
whatever shape you settle on. Re-read the whole diff, not the files you remember
touching.

### What hindsight actually reveals

Not style, and nothing a linter would have caught. The things only available
now:

- **The abstraction whose shape you now know.** Three near-identical branches,
  written one at a time, usually differ by a single parameter — and that is only
  visible once all three exist.
- **Scaffolding that outlived its purpose** — a defensive branch for a case that
  turned out impossible, a shim for a problem you later solved properly, a flag
  with one caller, an intermediate type nothing reads any more.
- **The thing you worked around.** Mid-build you routed around a limitation. Was
  it real? A workaround for an imagined constraint is the most satisfying thing
  on this list to delete.
- **A premise the card assumed that turned out false.** Worth recording whether
  or not you change the code. `sdlc-core`'s `references/verification.md` is about
  exactly this blind spot.
- **The seam you found late.** Testability usually improves once you know where
  the real boundary is, and a test written against the wrong seam is worse than
  the one you would write now.
- **Duplication this change introduced** that did not exist before it.
- **Names chosen before you understood the thing.** The cheapest fix here, and
  the one with the longest half-life.

### Pivoting is allowed

**Where a materially better solution is now visible, taking it is the right
call — including when that means rewriting work that already passes.** Working
code is not a reason to keep a worse design. It only feels like one because the
cost of the rewrite is visible and the cost of the design is not.

Bounds, because this is also how a card never closes:

- **The default outcome is "no change", and that is a pass** rather than a
  failure to find something. Most implementations are fine. Say you looked, and
  move on.
- **A better solution to the same scope, not a better scope.** `Out of scope`
  still holds and the acceptance criteria do not move. A better idea that needs
  more scope is a card (`feature-definition`), not a rewrite.
- **Judge the rework against what it earns.** A day's rewrite for a marginally
  nicer shape is gold-plating. An hour that removes a whole class of future bug
  is not.
- **A large pivot is the owner's call.** Say what you would change, what it
  costs and what it buys. A small contained improvement you simply make.
- **A rewrite resets the checks.** The gate runs fresh over the new shape, every
  acceptance criterion is re-verified, and anything that draws gets looked at
  again. Nothing carries over from the version you replaced.

Either way, **what the pass found goes in the card body** under *Found while
building*, and a settled design insight goes in the decision log
(`decision-log`). Whether the next card in this area starts from what this one
learned comes down to whether anyone wrote it down.

## Before calling it done

The full list is `card-contract`. It is not a summary of good intentions —
work through it. The five that get skipped:

1. **The gate passes, fresh, over the whole change together.** Not trusted from
   each step's own earlier run.
2. **Anything that draws something gets looked at** — `visual-review`, at review
   size, using the profile's render command. Not optional and not replaceable by
   the gate. In practice the gate has never caught a visual defect; looking has
   caught every one.
3. **Nothing from `Out of scope` crept back in.** Re-read the list against the
   full diff, read-only.
4. **Each acceptance criterion checked by a method the claim deserves**, and
   reported by its number. Grep verifies tokens; reading verifies language; and
   the file set you search must be the file set the criterion names. A term list
   cannot contain the thing you failed to think of. `sdlc-core`'s
   `references/verification.md` has the deciding question.
5. **Documentation updated in this change**, not deferred. If the card touched
   an env var, a config field, a data shape, a route, a CLI flag, a default, or
   any user-visible behaviour a guide describes, the matching page changes now.
   `sdlc-core`'s `references/documentation.md` has the triggers and which
   audience each document serves — the short version is that `README.md` is for
   consumers, `CONTRIBUTING.md` is for developers, and a reference page that
   mirrors code is the part that rots.

## Committing, where authority was granted

Only reached when Step 0's answer was yes. Where it was no, skip this entirely:
leave the tree as it is and point at `git diff`.

**`prep-commit` is a review gate, not a message generator.** It re-runs the
gate, reconciles the index against the working tree, reads the diff for the
conventions no linter checks, and says which type cuts a release. Any of those
can find something — and **a finding means the card is not done**, however
finished it looked a moment ago. That is the whole reason this runs before the
commit rather than after.

The order, and it matters:

1. **Work the definition of done** — everything except the git state. Gate,
   tests, the acceptance criteria, `Out of scope`, documentation, the hindsight
   pass, visual pass.
2. **Run `prep-commit`.** Not from memory: the index reconciliation and the
   convention review are the parts that catch what the gate can't, and they only
   happen if the skill actually runs.
3. **If it surfaced anything, the card is not done.** Fix it, then re-run the
   gate and and re-check the affected done items before trying again.
   Don't commit a tree with a known finding and file the fix as a follow-up.
   Closing that loop is the whole reason this sequence exists.
4. **Commit, with explicit paths.** Never `git add -A`, never `git add .`,
   never `git commit -a`. The message is the one `prep-commit` produced, and
   nothing is added to it — no `Co-Authored-By`, no "Generated with", no
   attribution of any kind.
5. **Report the hashes**, so the work can be reviewed or undone.

Two things worth being explicit about:

- **Moving the card and writing its body are not git operations.** The board is
  not in the repo, so recording and moving to `Done` never dirty the tree and
  never need to be inside the commit.
- **Still never push.** Step 0's boundary holds regardless of how finished the
  work is.

## Recording it

The card is the only history, so everything worth keeping goes in its body. A
draft's body is not a project field, so it cannot be written through the MCP —
compose the new body in a file and replace it wholesale, keeping what is already
there and appending **Shipped as**, **Settled during the build**, and **Found
while building**. The exact shape is in `card-contract`.

Then:

- Move the card to `Done`.
- If the build surfaced a settled decision worth keeping, add it to the decision
  log. That file is still a file.
- If it surfaced work that isn't this card's job, make it its own card —
  `feature-definition` if it needs scoping, a one-line card if it doesn't.
  Never restate it in prose in every closing summary instead.

## Closing out a batch

Where several cards are being worked as a deliberate subset of the backlog,
`batch-work` wraps this skill and front-runs every card's decisions in one round
up front — reach for that rather than looping this one by hand.

When several cards land together, do one pass over them as a group before
saying they're done. Each one passing alone doesn't mean the joins work — this
pass has already caught an interaction that neither card owned alone. The
procedure is in `card-contract`; the short version is: re-read the cards
together for shared assumptions that are now inconsistent, re-run the gate over
the lot, and re-run the visual pass against the **real** configuration rather
than a throwaway one.

## Finishing up

Leave the environment as you found it: no daemon running, no device held, no
dev server on a port someone else needs, no throwaway config left behind.

Report what shipped and what's left in plain text. If commits were authorised,
say what landed and point at the log; if not, point at `git status` and
`git diff` and hand off to `prep-commit` if a drafted message would help.

## What this is not

It doesn't decide what to build (`feature-definition`), doesn't do the visual
pass itself (`visual-review`), doesn't do the board mechanics
(`project-board`), and doesn't tell you *how* to build any particular piece —
that's CLAUDE.md plus the card's own direction. It never pushes, never opens a
PR, and never writes a ticket file or progress log that a repo has
deliberately never had.
