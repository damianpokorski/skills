---
name: feature-definition
description: Turns a loose idea, review finding or design handoff into a scoped card on the board, after a scoping pass in rounds grounded in the code. Use when there is no card yet and one is needed ("I want to build X", "spec out Y", "turn this into tickets", "spike this"), when findings need somewhere to go, or when something is broken and needs scoping before it is fixed. Does not write code.
---

# Feature definition

Gets from "we should build X" to a card worth building. Upstream of
`feature-work`.

**The input is an engineer's intent and the output is a draft for them.** Every
decision belongs to the engineer: what is worth building, the answers to the
questions this skill asks, the design direction. This skill drafts; it does not
decide. What it keeps from heavier processes is the part that earns its keep:
**doing the thinking before the code exists.**

The profile (`.claude/sdlc.md`, imported by CLAUDE.md) supplies for the board's
coordinates and the decision log's
path. The card template and what each section must hold are `card-contract`'s;
this skill is the process for filling it honestly.

## Step 1: ground yourself

Read before asking anything: the decision log (which IDs this touches, and
whether the idea sounds like fixing a deliberate gap, in which case that gap's
revisit condition is the first question); the board, including parked columns
and `Done` (a `Done` card covering it means a change to shipped behaviour); the
code for the area (where no decision exists, the nearest implementation *is*
the ground truth); and whatever prompted it. A `repo-review` or `visual-review`
findings list arrives in the shape of `templates/findings.md` with each
finding's `Class`, `Severity` and `Destination` set, which pre-settles most of
the scope boundary.

Come out with a named list: which decisions, gaps, regions and cards this
brushes against. That list is what makes Step 4 an interrogation instead of
small talk.

## Step 2: check for conflicts

Compare against every decision it touches. When there is a conflict, say so;
don't work around it quietly, and don't assume the older decision wins. Propose
the amendment in the log's format and get it agreed **before** anything cites
the old version (`decision-log`). If the idea needs a *new* settled decision, a
format, a protocol, a boundary, that is an entry written now.

## Step 3: data structures and migration

**Work out what this does to stored data before asking anything else**; the
answer changes which questions matter. Go and look, don't infer: schema files,
tables, columns; event payloads; the on-disk shape; derived wire types; any
fixture the schema is self-tested against. "None" is a common and good answer;
say it explicitly.

Classify the change, because the class is the cost: **additive** (a new field
with a default, usually free), **structural** (a one-time transform, real but
bounded), **breaking** (a transform *and* a decision about data that can't be
mapped, the expensive one). Defaults cannot express the third class, which is
why it is named at scoping time. Two traps: a default applies at parse time and
does not write itself to disk, so a field that must be present on disk is a
migration; and a hand-editable store carries comments and ordering a transform
that rebuilds plain objects discards.

Fold into the rounds: can it be additive instead (a rename is often an add plus
a deprecation)? Does existing data have to survive? What happens to data that
can't be mapped? Is rollback needed? Record the answer in `Data`, and make the
migration an acceptance criterion whose check covers the five things the card
template lists; `sdlc card lint --ready` fails a structural or breaking card
without one.

## Step 4: grill it, in rounds

**Ask in rounds.** Map the idea as a decision tree; the **frontier** is every
question whose prerequisites are settled. Ask the whole frontier, wait,
recompute. A trivial idea's frontier empties in one round; a feature that moves
a boundary takes four. Format every round so the owner can answer by number:

```
### Round N

1. **<the question>**
   *Suggested:* <your recommendation, where you have one>
```

**Give a recommendation wherever you have one.** Use `AskUserQuestion` where
the options are closed, with the trade-off in the question; a rendered or ASCII
preview of two directions beats a paragraph.

**Never ask for something the repo can answer.** Facts are yours to fetch; the
owner's time is for decisions. Stronger: **carry the evidence into the
question**, grounded by the method the claim is made of (grep a token, read
language, run a behaviour, [`verification.md`](../../references/verification.md)):

> "The existing mute handler at `src/audio/mute.ts:40` mutes per-device and
> treats a missing app as a no-op. Should per-app mute follow that, or error?"

That lets the owner correct the **premise**, which is the most valuable thing a
round can surface.

**What to grill**, as branches of the tree, not a checklist to read out:

- **Why, and for whom.** If the owner cannot articulate it, that *is* the
  answer, and the card is not ready.
- **The scope boundary**, and **what is explicitly out**, said back as a list
  and confirmed. An unwritten boundary is not a boundary.
- **Exact behaviour on success and on failure.** Edge cases, error codes,
  retries, an absent or malformed input. The branch most often skipped, and the
  one whose absence surfaces during the build.
- **Surface area.** A new resource (the full checklist applies), a change to an
  existing one, or something else; this decides the shape of everything below.
- **Dependencies, both directions.**
- **Observability.** How anyone will know it works once it ships; something
  nobody can see working is something nobody can tell has broken.
- **Security**, where a trust boundary is crossed; say so where none is.
- **Accessibility**, wherever `Visual` is anything but `none`: which states
  appear, what distinguishes them without colour, the contrast pair, the focus
  treatment, with [`targets.md`](../../references/targets.md)'s numbers. The
  design decision is the engineer's; this branch gets it stated.
- **Defects**, where the card is a fix: what happens versus what should, the
  exact reproduction, symptom or cause, what else shares the cause. The
  reproduction becomes `AC1`, met by a check that failed before the fix.
- **Anything genuinely undesigned**, named now, so a title does not imply a
  design that doesn't exist.
- **Where it physically fits**, under a binding constraint: key space on a
  device, screen real estate, a fixed layout.

**Where the honest answer is "I would have to see it", stop asking and go and
see**: `prototype` builds a throwaway with no card and comes back with the
answer.

**Every answer needs a destination.** An observability, security, accessibility
or rollback answer becomes either a criterion in the card's pattern (metric,
threshold, condition, measurement method) or an explicit `Out of scope` line.
"Agreed in a round" is not a destination.

**Confirm feasibility, don't solutionise.** Say whether it can be done and flag
what looks disproportionate, then stop. The card says what, not how; a design
written into the card pre-commits `feature-work` to an approach nobody
reviewed. A flagged risk is one `Risk:` line in `Options considered`.

**When the idea came from a findings list**, scope and out-of-scope are mostly
answered by which findings were confirmed; don't re-run that pass.

**The frontier is empty when** every branch has been visited and nothing is left
assumed, checked specifically against earlier answers that opened a question
you skipped past.

## Step 5: slice it, vertically

If the idea is bigger than one card, split before writing. A **vertical** slice
is one user-visible capability end to end, demonstrable when done; a
**horizontal** one is a layer, demonstrable only when all layers land. Default
to vertical; phase horizontally only where nothing is demonstrable yet, and say
so. Splitting costs reviews, commits and closing passes, so propose the
breakdown as a list with the trade-off and get sign-off before writing.

## Step 6: play it back

Before writing anything, summarise as a scannable list what the rounds settled:
the boundary, what is out, the data class and migration, the criteria you are
about to write, anything still open. The owner is reading for the one thing you
heard wrong.

## Step 7: write the card

Fill `templates/card.md` into a file (`templates/spike-card.md` or
`templates/trivial-card.md` where those apply). Run
`sdlc card lint <file> --ready --title '<title>'` and fix what it reports, then
create it: `sdlc board create --title <t> --body <file> --status <ready
column>`. Where the profile says `Project number: none`, the card goes in the
reply in full and you say so. Scope, the confirmed out-of-scope list, open questions and options
weighed go in the **body**, not the title. Set `Status` only; **don't set
`Priority` or `Size`**, because prioritisation is the engineer's input and a
written value manufactures signal nobody decided.

## Step 8: check it is ready, and hand off

**The judgment items** of the definition of ready in `card-contract`, now that
the lint has passed. The item that fails most often is
`Open questions`: settle it, split it out as a spike, or park the card; never
hand it over with the question attached. Across the set: every piece of agreed
scope maps to exactly one card; dependencies are mutually consistent; every
decision ID resolves.

Say the card exists, with its title and column, and that it passed. **Don't
start building**; that's `feature-work`. Say which track you are proposing
(full, spike, `[Trivial]`) in one clause and let the engineer correct it;
sometimes the answer after Step 1 is "this is a two-line fix, here is the card".

## What this is not

It doesn't build anything (`feature-work`), doesn't verify anything visually
(`visual-review`), doesn't do the board mechanics itself (`project-board`), and
doesn't override the decision log; it's the process for amending it correctly
when a feature genuinely requires that.
