---
name: visual-review
description: Renders a project's visual surface fresh, looks at it at true review size, operates it by keyboard, and produces findings confirmed against source. Use whenever something that draws changed (a component, theme, layout or widget), when asked how something looks or to review a design against a handoff, and before closing any card with a visual surface. Does not build or fix.
---

# Visual review

**A gate with no visual checks catches no visual defects, and most gates start
that way.** Looking is the *third* mechanism, behind contrast tests over the
token set and `axe` in the suite, both of which belong in the gate;
[`targets.md`](../../references/targets.md) ranks all three. This is the
procedure for the third, which nothing replaces;
[`references/why.md`](references/why.md) has the reasoning.

Two call sites, one procedure: *generating* a findings list for
`feature-definition` to scope from, or *confirming* one card's visual change is
correct inside `feature-work`.

The profile (`.claude/sdlc.md`) supplies the render command, the review size, the themes, the
**Targets** and the **Accessibility** level. If **Visual surface** is `none`,
this skill doesn't apply; say so and stop.

## The procedure

### 1. Render fresh, every declared target

Run the profile's render command now. **Never reuse an earlier image**, and
never trust a committed baseline over a regenerated one. A tier declared in the
profile that never gets rendered is a claim, not a target, and reliably the one
that breaks; where a tier is declared with partial parity, check what the
profile excludes before reporting its absence.

The matrix is routes × declared targets × both themes × `prefers-reduced-motion`
× `forced-colors`, plus a frame at the first focus stop. `templates/visual-matrix.spec.ts`
produces exactly that as a Playwright contact sheet; a project that adopts it
points its render command at it, and this step becomes "open the sheet". Where
the project renders through the path the real thing uses, what it draws is what
ships; where it doesn't, say so. For one component, render a strip of its
states side by side.

### 2. Look at it, at review size

**Review size is 1.0.** Things that look fine at 2× are illegible at true size;
render at 2× only to inspect a detail already found. Check:

- **Legibility at the real size**: can you tell what each element is without
  already knowing?
- **Collisions**: glyphs crossing labels, text over a meter track, a descender
  into the row below.
- **Empty and extreme states**: nothing, zero, one item versus many plus
  overflow, the longest realistic label.
- **Flat and spiky data**: a sparkline that reads well oscillating can become a
  solid block when the value barely moves.
- **Both ends of the palette.** Light palettes catch contrast problems dark
  ones hide.
- **Target size and spacing, measured** from computed styles, not the image. An
  undersized target can conform via 2.5.8's spacing exception and a 24px one 2px
  from its neighbour can fail; `targets.md` has the circle test.
- **Contrast against the declared level, measured.** AA is 4.5:1 for normal
  text, 3:1 for large text and UI components. Eyeballing passes 3.8:1. Where the
  token set carries contrast tests, a failure here is a pair they don't cover.
- **Colour as the only signal**: check in greyscale when a state colour was
  added.
- **Stated formulas, not resemblance**, where a handoff specifies a blend, a
  ratio or a scale.
- **Assets that resolved to the wrong thing**: a 16px monochrome icon where a
  128px colour one was meant. The resolver reports success either way.
- **Defaults showing through**: an unstyled frame, a white fill behind a header,
  a platform control that never received the theme.
- **Content duplicated across repeated elements**: each individually right,
  which is why no check flags it.
- **Platform divergence**, where more than one renderer exists.

### 2b. Operate it

Three Level A criteria, required by the AA floor, are reachable no other way:
contrast tests cannot see them, `axe` cannot detect a keyboard trap or focus
order, a still image has nothing focused. Where anything interactive changed:

- **Tab from the top and name every focus stop in order** (2.4.3).
- **Confirm focus is visible at every stop** (2.4.7) **and not covered** by a
  sticky header, drawer or overlay (2.4.11); capture a render *at* a stop.
- **Confirm focus escapes every overlay** (2.1.2): open, Tab to the end, Escape.
- **Confirm every pointer action has a keyboard path** (2.1.1), and Enter and
  Space do what the control looks like it does.
- **Re-render with `prefers-reduced-motion: reduce`** and confirm the reduced
  path differs; where the regression suite forces the setting, the motion that
  ships is otherwise unreviewed.
- **Re-render with `forced-colors: active`**, where author colour is discarded.
- **Read the accessibility tree for the changed subtree** and compare the
  announced name to the visible label (4.1.2, 2.5.3).

A prototype narrows this deliberately and says so in `Checked`. A card does not.

### 3. Verify every finding in source before keeping it

**A rendering difference is a lead, not a finding.** Read the code that produced
it; a launcher showing `?` for an app that isn't installed, a `<tag>` rendering
escaped, an alignment that is already right in source are leads to drop. Don't
report a finding that source-reading doesn't confirm.

### 4. Classify and write

Each finding in the shape of `templates/findings.md`. The kind goes in the
claim line: **structural** (wrong state, missing element, unreadable at size),
**cosmetic** (spacing, colour, weight), **fails the declared level** (a measured
ratio, size or focus treatment below the bar, or any Level A criterion the
operate pass caught: always `Severity: blocking`, with the criterion number in
`Criterion`, because a 3.8:1 pair would otherwise read as deferrable colour),
or **not a defect** (say so rather than dropping it). `Method` names the render
you looked at. `Severity` is blocking, should-fix or nit; `feature-definition`
inherits scope from the list and an unranked one makes that arbitrary.

### 5. Output

- **Audit mode:** the findings list, to `feature-definition` if it needs
  scoping, otherwise straight to `feature-work`. This skill never fixes
  anything.
- **Verify mode** (inside `feature-work`): pass or fail against what the change
  intended, naming exactly what you looked at, cited in `Verified by`.

## When a committed baseline is the mechanism

Where the render path *is* a screenshot suite with committed PNGs: regenerate
against the real thing, not whatever is on disk; **byte-identical baselines
within one group are a finding**, almost always a test not exercising the state
it is named for; and an intentional change means regenerating, **reviewing the
new images by hand**, and committing them. The regeneration is not the review.

## What this is not

It doesn't fix anything (`feature-work`), doesn't scope work
(`feature-definition`), doesn't choose or apply a design system
(`design-system`), doesn't cover launching the app generally (the `run` skill
where available), and doesn't replace the gate.
