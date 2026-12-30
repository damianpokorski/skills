---
name: decision-log
description: Records a settled architectural, dependency or tooling decision, amends one that turns out wrong, and checks new work against what is settled. Use when a choice is made that future work should not re-litigate, when a decision looks wrong or blocks the work, when a deliberate gap needs recording, or when asked what has been decided.
---

# Decision log

A decision log earns its keep only if the next piece of work actually reads it
and cites it. That makes the discipline mostly about two things: writing an
entry someone can cite, and never working around an entry quietly.

The project's log lives wherever `.claude/sdlc.md`'s **Decision log** section
says. Read that first; the path and the ID format differ per repo.

`sdlc decisions lint` checks the log's shape, that IDs are unique and
sequential, that every ID cited in CLAUDE.md resolves, that every deviation is
on the deviation list, and lists the open `VERIFY` markers with `--verify`. Run
it after writing or amending an entry.

## The four kinds of entry

Don't collapse these. They look similar and behave very differently.

| Kind | What it is | Where |
| --- | --- | --- |
| **Decision** | A settled choice with alternatives that lost. Gets an ID. Cited by cards and commits. | The decision log |
| **Deliberate gap** | A known shortfall, accepted on purpose, with the condition for revisiting it | The log, or a named CLAUDE.md section; **check which this repo actually has** |
| **Deviation** | A decision to differ from a shared SDLC default. Gets an ID like any decision | The log holds *why*; CLAUDE.md's deviation list holds *that it exists* |
| **Idea** | Unscoped, not committed to, nobody has agreed to do it | A board card, never a file |

The failure mode is an idea written as a decision. An entry that says what
*should* happen, with no alternatives weighed and nothing actually chosen, is an
idea wearing a D-ID, and six months later something cites it as settled. The
template's `Status` and `What lost` lines exist to make that visible.

### A deviation is split deliberately

**CLAUDE.md's list is authoritative and exhaustive, this log holds the reasoning,
and the profile holds the operational fact.** Never a second copy of the list.
[`authority.md`](../../references/authority.md) has the full division. Write all
three in the same change; "we'll update the docs after" never happens.

**Before writing one, check whether it is really local.** If other repos have
already deviated the same way, it is the practice, and the shared reference is
wrong. The entry to write then is "change the shared default", not one more
copy of the same local note.

## Writing an entry

`templates/decision-entry.md` is the shape: a level-3 heading
with the ID, an em-dash and the rule, then `Status`, `Why`, `What lost`,
`Revisit when` (required for a gap) and `VERIFY` (where the entry rests on a
behaviour nobody has confirmed). Each line is one or two sentences; an entry
long enough to need skimming will get skimmed.

- **The rule**, in the present tense and as a statement, not a story: "Hardware
  resolves by name, never by index."
- **Why** is the forcing constraint. Not "it's cleaner": the thing that goes
  wrong otherwise. `hwmonN` renumbers between boots; that sentence is the whole
  entry's value.
- **What lost**, when a fork was real. A decision with no rejected alternative
  usually wasn't a decision, and "no real fork" is an honest answer.
- **`VERIFY`** tells a future reader which entries are load-bearing assumptions
  rather than established fact. Whoever next touches that area confirms it and
  records what they confirmed.

**An existing log with its own shape keeps it** until someone migrates it in
one change; mixing shapes in one file is worse than either. A new log starts
from the template. `sdlc decisions lint` detects a log that predates the
template (no entry has a `Status` line), reports that once, and still resolves
every ID; `legacy.decisions` in `.claude/sdlc.json` records the choice to
leave it so.

### A deliberate gap needs its revisit condition

A gap without one becomes permanent by accident. Write what would have to happen
for it to be worth fixing; "revisit only if it actually bites" is the standing
form. When a new idea proposes fixing a gap, ask first whether that condition
has now been met, before scoping anything.

## Amending one

The decisions worth having are the ones that occasionally turn out wrong, so
amendment is normal; doing it silently is not.

1. **Say so explicitly.** Don't quietly work around a decision, and don't
   assume the old one wins because it is older.
2. **Propose the amendment in the log's own format**, before anything cites the
   old version. A card citing an ID the log is about to contradict is worse than
   no card at all.
3. **Keep the ID.** Update the text and set `Status: amended <date>`. Downstream
   citations keep resolving.
4. **Get it agreed.** An amendment is the owner's call.
5. **Don't leave the old description stale** once the thing is fixed. A closed
   gap gets its entry marked, not left describing a shortfall that no longer
   exists.

Step 2 matters because an amendment found late is the expensive part. A handoff
that looks like one feature can need existing decisions amended before any
ticket makes sense, and a ticket written first cites the version that is about
to change.

## Checking work against it

This belongs at the front of scoping (`feature-definition`), not at the end of a
build.

- Read every entry the idea touches, not just the one that seems closest.
- Come out with a named list: which IDs, which gaps, which regions does this
  brush against? That list turns a scoping pass into a real interrogation.
- If the idea needs a *new* settled decision, a format, a protocol, a boundary,
  that is an entry written now, at scoping time.
- If a build confirms something flagged `VERIFY`, record what was confirmed, in
  the card body or the log itself.

## Where a decision does *not* go

- **Not in a commit body alone.** Commits are findable only if you already know
  what you're looking for.
- **Not only in CLAUDE.md prose.** CLAUDE.md states the rule; the log holds why.
  Where a project keeps its deliberate gaps in a named CLAUDE.md section, that is
  the one exception, and the profile records it. **Don't assume that section
  exists**; grep before citing it. A repo whose positions are real but unnamed
  and uncited has no decision log, however much prose it carries.
- **Not in a card body.** A card records what happened to one piece of work. A
  decision outlives the card.
- **Not duplicated across two of these.** If the rule and the reasoning drift
  apart, the next reader gets to pick which one to believe.

## What this is not

It doesn't decide anything by itself, doesn't scope work
(`feature-definition`), and doesn't override the log it maintains. It is the
process for amending one correctly when work genuinely requires it, not a way
around it.
