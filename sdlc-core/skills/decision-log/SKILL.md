---
name: decision-log
description: Records a settled architectural, dependency or tooling decision, amends one that turns out to be wrong, and checks new work against what is already settled. Use when a choice gets made that future work should not re-litigate, when a decision looks wrong or blocks the work, when a deliberate gap needs recording as accepted rather than forgotten, or when asked what has already been decided. Keeps preferences and their reasoning in one citable place instead of scattered across prose, commit bodies and card comments.
---

# Decision log

A decision log earns its keep only if the next piece of work actually reads it
and cites it. That makes the discipline mostly about two things: writing an
entry someone can cite, and never working around an entry quietly.

The project's log lives wherever `.claude/sdlc.md`'s **Decision log** section
says. Read that first — the path and the ID format differ per repo and this
skill does not assume either.

## The four kinds of entry

Don't collapse these. They look similar and behave very differently.

| Kind | What it is | Where |
| --- | --- | --- |
| **Decision** | A settled choice with alternatives that lost. Gets an ID. Cited by cards and commits. | The decision log |
| **Deliberate gap** | A known shortfall, accepted on purpose, with the condition for revisiting it | The log, or a named CLAUDE.md section — **check which this repo actually has** |
| **Deviation** | A decision to differ from a shared SDLC default. Gets an ID like any decision | The log holds *why*; CLAUDE.md's deviation list holds *that it exists* |
| **Idea** | Unscoped, not committed to, nobody has agreed to do it | A board card, never a file |

The failure mode is an idea written as a decision. An entry that says what
*should* happen, with no alternatives weighed and nothing having actually been
chosen, is an idea wearing a D-ID — and six months later something cites it as
settled.

### A deviation is split deliberately

A deviation from a shared practice is the one kind that lives in two files at
once, so the split has to be strict or it becomes two sources of truth:

- **CLAUDE.md's deviation list** holds the one-line statement and this entry's
  ID. It is authoritative and exhaustive — *anything not on it follows the
  shared default.*
- **This log** holds the reasoning: the forcing constraint, what lost, when it
  was agreed.
- **The profile** holds the operational fact where a skill needs to act on it,
  and never a second copy of the list.

Write all of them in the same change. A deviation recorded in one place and not the
others is the exact drift this arrangement prevents. The gap is always "we'll
update the docs after", and that never happens.

**Before writing one, check whether it is really local.** If other repos have
already deviated the same way, it is not an exception: it is the practice, and
the shared reference is wrong. The entry to write then is "change the shared
default", not one more copy of the same local note. See `repo-structure.md`.

## Writing an entry

Match the log's own existing format exactly; don't improvise a variant. An entry
usually carries four things:

- **An ID** and a one-line statement of what was decided, in the present tense
  and as a rule, not as a story: "Hardware resolves by name, never by index."
- **Why** — the forcing constraint. Not "it's cleaner": the actual thing that
  goes wrong otherwise. `hwmonN` renumbers between boots; that sentence is the
  whole entry's value.
- **What lost**, when a fork was real. A decision with no rejected alternative
  usually wasn't a decision.
- **`VERIFY`**, when the entry rests on a library or API behaviour nobody has
  actually confirmed. This is the most useful marker in the log. It tells a
  future reader which entries are load-bearing assumptions rather than
  established fact. Whoever next touches that area confirms it and records what
  they confirmed.

Keep it short. An entry long enough to need skimming will get skimmed.

### A deliberate gap needs its revisit condition

A gap without one becomes permanent by accident. Write what would have to happen
for it to be worth fixing. "Revisit only if it actually bites" is the standing
form.

Treat it as a real instruction. When a new idea proposes fixing a gap, ask first
whether that condition has now been met, or whether the idea is addressing a
hypothetical. Ask before scoping anything.

## Amending one

The decisions worth having are the ones that occasionally turn out wrong, so
amendment is normal — doing it silently is not.

1. **Say so explicitly.** Don't quietly work around a decision, and don't
   assume the old one wins because it is older.
2. **Propose the amendment in the log's own format**, before anything cites the
   old version. A card citing a D-ID the log is about to contradict is worse
   than no card at all.
3. **Keep the ID.** Update the text, note what changed and when. Downstream
   citations should keep resolving.
4. **Get it agreed.** An amendment is the owner's call.
5. **Don't leave the old description stale** once the thing is fixed. A gap
   that has been closed gets its bullet removed or rewritten, not left
   describing a shortfall that no longer exists.

A real example of why step 2 matters: one project's design handoff looked like
a single feature and turned out to need two new decisions added and two
existing ones amended before a single feature ticket made sense. Had the
tickets been written first, four of them would have cited the wrong versions.

## Checking work against it

This is the part that makes the log worth maintaining, and it belongs at the
front of scoping (`feature-definition`) rather than at the end of a build.

- Read every entry the idea touches, not just the one that seems closest.
- Come out with a named list — which IDs, which gaps, which regions does this
  brush against? That list is what turns a scoping pass into a real
  interrogation instead of generic questions.
- If the idea needs a *new* settled decision — a format, a protocol, a
  boundary — that is an entry written now, at scoping time, not a side effect
  discovered during the build.
- If a build confirms something flagged `VERIFY`, record what was confirmed.
  Where the agent never opens a PR, there is no PR description for that context
  to live in, so it goes in the card body or the log itself.

## Where a decision does *not* go

- **Not in a commit body alone.** Commits are findable only if you already know
  what you're looking for.
- **Not only in CLAUDE.md prose.** CLAUDE.md states the rule; the log holds why
  it is the rule and what it cost. Where a project keeps its deliberate gaps in a
  named CLAUDE.md section, that is the one deliberate exception — and the profile
  records it.

  **Don't assume that section exists.** It is far rarer than it looks — a repo is
  more likely to have settled positions scattered inline across topical sections,
  with no IDs to cite at all. Grep before citing it. A repo whose positions are
  real but unnamed and uncited has no decision log, however much prose it
  carries, and every deviation it declares will correctly read as *no entry
  yet*.
- **Not in a card body.** A card records what happened to one piece of work. A
  decision outlives the card.
- **Not duplicated across two of these.** If the rule and the reasoning drift
  apart, the next reader gets to pick which one to believe.

## What this is not

It doesn't decide anything by itself, doesn't scope work
(`feature-definition`), and doesn't override the log it maintains — it is the
process for amending one correctly when work genuinely requires it, not a way
around it.
