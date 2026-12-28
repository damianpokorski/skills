---
name: design-system
description: Chooses a design system for a project, records the choice, and governs working within one once chosen — tokens over literals, what counts as a deviation, and how a visual change stays consistent. Use when a project needs a visual direction decided, when asked which design system to use, when a new visual surface is being added and it isn't clear what it should read from, or when styling has started drifting into literals. Does not review how the result looks — that's visual-review.
---

# Design system

Two jobs: picking one, and then not quietly leaving it.

The second is the one that actually bites. A design system is abandoned not by
decision but by a hundred small literals, each individually reasonable, until
the tokens describe a system nothing uses.

Read `.claude/sdlc.md` for the project's current answers — **Visual direction**,
**Component system** and **Tokens**. `none` is a legitimate answer to the first
two, not a gap to be filled: don't introduce a design system as a side effect of
building something else.

## Choosing one

**This is a stack decision point, not a free choice.** `sdlc-core`'s
`references/stack.md` has the five legitimate answers for visual direction and
the two for component system, with what each is right for — read it first,
where that plugin is installed. The two headline points:

- **Adopt before you invent.** A direction that has survived a real build, with
  tokens already proven against real content, beats a fresh set. Adopting means
  taking the token files and the two or three rules that make the system
  legible — not the components, which belong to their own project's markup.
- **A shared system that isn't finished yet is its own answer: not yet.** Don't
  adopt early, don't copy its built output in, and don't propose it for a new
  project on the strength of being nearly ready. Check whether it's ready rather
  than assuming either way; adopting one early is a conversation with the owner
  and a decision-log entry, never a call made mid-build.

### Making the choice

Decide **visual direction** and **component system** separately. They get
conflated, and the common answer here — tokens from a system, components the
project's own — is only reachable if they're asked as two questions.

Use `AskUserQuestion` and put the trade-off in the question, not in a paragraph
after it. A rendered or ASCII preview of two directions beats a description of
either.

Then **record it in the decision log** (`decision-log`) with what lost and why,
and write both answers into `.claude/sdlc.md`. A visual direction that isn't
written down as a decision gets re-litigated by the next visual change — and
`repo-review` reads an unrecorded choice as drift rather than as a choice.

## Working within one

### Tokens, not literals

Read the token files **before** styling anything new. Every colour, size,
radius and duration is a token there, not a literal. This is the rule that the
whole thing rests on, and the one most easily eroded.

Three patterns worth copying, each of which has held up in practice:

- **Give each token a meaning, not a value.** A token named for state is
  enforceable — `--accent` meaning selection, current context, primary action,
  focus. One named for its colour is not.

  Reservations matter most here. Where a project holds a second colour for
  exactly one purpose, such as a drag state, a dragged item can never be
  mistaken for a selected one. That reservation is the system's whole value, and
  using the colour for anything else quietly destroys it.
- **A non-uniform scale is load-bearing.** Where spacing and radius are
  deliberately not a 4px grid, the odd values are doing work at that density.
  **Copy them; don't round to the nearest 4 or 8.** This is the single most
  common way a careful system gets flattened.
- **Separate what fonts mean.** Where a project assigns one family to names and
  another to numbers and machine strings, the rule holds with no exceptions —
  a label and its reading sit in the same row and are never the same font.

### Deviating

A deviation is allowed. A silent one isn't.

- If a new surface genuinely needs a value the system doesn't have, **add the
  token** rather than writing the literal. One literal is a shortcut; the
  twentieth is a second design system.
- If it needs a *rule* the system doesn't have, that's a decision-log entry.
- If it needs to break an existing rule, say so and get it agreed. The rules
  worth having are the ones that occasionally feel inconvenient.

### Keeping copies in sync

A token set often exists in more than one place: a package and an Astro theme,
a `src/` source and a built `dist/`, a design file and the code. Say which one is
the source, and sync the others by hand, deliberately.

Two copies that drift are worse than one copy that is inconvenient, because the
next reader gets to pick which to believe. Where a build can fail on drift, make
it fail.

### Things that are deliberately absent

Worth knowing, because each gets proposed as an obvious improvement:

- **No icon library**, where icons are single glyphs from the project's own
  mono family. Adding one brings a second visual language.
- **No fetched remote assets**, such as favicons or CDN fonts. A mark generated
  in the project's own palette is more consistent, and it doesn't phone home.
- **No emoji anywhere** — UI, docs, or commit messages — where a project bans
  them.

Check the project's own rules before assuming any of these apply; they're
examples of the category, not universals.

## What this is not

It doesn't review how anything looks (`visual-review`), doesn't build the
surface (`feature-work`), doesn't produce charts or data visualisations (the
`dataviz` skill), and doesn't define the available answers — that's the stack
(`references/stack.md`). It never adopts a shared system that isn't ready, and
never introduces one as a side effect of building something else.
