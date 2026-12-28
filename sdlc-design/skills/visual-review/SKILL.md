---
name: visual-review
description: Renders a project's visual surface fresh, looks at it at true review size, and produces a findings list each confirmed against live source — the pass automated checks cannot do. Use whenever something that draws changed (a component, a theme, a layout, a widget), when asked to check how something looks or review a design, when a design-fidelity sweep against a handoff is wanted, and before closing any card with a visual surface. Produces findings in audit mode, or a pass/fail against intent in verify mode. Does not build or fix anything.
---

# Visual review

**In practice, the gate has never caught a visual defect. Looking has caught
every one.** This is that procedure.

Two call sites, one procedure: *generating* a findings list for
`feature-definition` to scope from, or *confirming* one card's visual change is
actually correct inside `feature-work`.

Read `.claude/sdlc.md` for the render command, the review size, the themes to
check, the **Targets** this project supports and its **Accessibility** level. If
**Visual surface** is `none`, this skill doesn't apply — say so and stop rather
than improvising a way to look at something.

**Render every declared target, not just the convenient one.** A tier in the
profile that never gets rendered is a claim, not a target, and it is reliably
the one that breaks. Where a tier is declared with partial parity, check what
the profile says is excluded before reporting its absence as a defect.
`sdlc-core`'s `references/targets.md` has the tiers, their thresholds and the
accessibility thresholds, where that plugin is installed.

## Why this exists

Every defect this procedure has caught was **a correct program drawing the
wrong picture**. That's the class automated checks structurally cannot see:

| Found | Why the checks missed it |
| --- | --- |
| Sparklines hugging the bottom of a key | the buffer was numerically correct |
| A muted-mic strike crossing its own label | both drew at their intended coordinates |
| An app resolving to a 16px monochrome icon | the resolver returned a valid file |
| White default fills behind every header | the frames existed with correct geometry |
| Two labels duplicated across adjacent readings | each label was individually right |
| A sheet rendering wrong on web only | the component tested green on native |

## The procedure

### 1. Render fresh

Run the profile's render command now. **Never reuse an earlier image.**

A renderer that reads live state describes a machine that no longer exists the
moment anything changes.

A stale committed baseline is just as bad, and has already produced a false
negative in practice: a real finding was confirmed only after regenerating
against the real container, rather than trusting the baseline sitting on disk.

Where the project renders through the same path the real thing uses, what it
draws is what ships. Where it doesn't, say so — a preview that diverges from
production is a lead about the preview, not about the UI.

For one component rather than a whole screen, render a strip of its states side
by side, driving the component directly.

### 2. Look at it, at review size

**Review size is 1.0.** Things that look fine at 2× are illegible at true size,
and things that look fine with one dataset collapse with another. Both failure
modes have happened. Render at 2× only to inspect a detail you have *already*
found.

Specifically check:

- **Legibility at the real size** — can you tell what each element is without
  already knowing?
- **Collisions** — glyphs crossing labels, text overlapping a meter track, a
  descender into the row below.
- **Empty and extreme states** — nothing playing, a sensor missing, zero, one
  item versus many plus overflow, the longest realistic label.
- **Flat and spiky data** — a sparkline that reads well while oscillating can
  become a solid block when the value barely moves.
- **Both ends of the palette.** If colour changed, render the light theme as
  well as the dark one. Light palettes have caught contrast problems the dark
  one hid.
- **Contrast against the declared level**, not by eye. AA is 4.5:1 for normal
  text and 3:1 for large (≥24px, or ≥18.66px bold) and for UI components; AAA
  is 7:1 and 4.5:1. Eyeballing passes things that measure at 3.8:1, which is
  why the token set should carry contrast tests — if it does, a failure here
  means a pair the tests don't cover.
- **Focus, visible and unobscured.** Easy to lose behind a sticky header or a
  drawer, and invisible in a screenshot taken without focusing anything.
- **Colour as the only signal.** A state shown by hue alone disappears for a
  colourblind reader and in greyscale. Check the render in greyscale if the
  change introduced a state colour.
- **Stated formulas, not resemblance.** Where the design handoff specifies a
  blend, a ratio or a spacing scale, check the actual computed value against it.
  An eyeballed resemblance is not a fidelity check.

### 3. Verify every finding in source before keeping it

**A rendering difference is a lead, not a finding.** Read the code that produced
it.

This is not optional bookkeeping. It is what keeps the output worth reading.
Leads investigated this way and rightly dropped:

- A launcher showing `?` for an app that genuinely isn't installed.
- A `<tag>` in a title rendering escaped — correctly.
- Weekday alignment and a swatch-row overflow that were already right in source.

Don't report a finding that source-reading doesn't confirm.

### 4. Classify what's left

- **Structural** — wrong state shown, missing element, wrong grouping or
  layout, unreadable at size.
- **Cosmetic** — spacing, colour, weight, typography.
- **Not a defect** — correct behaviour that merely looks surprising. **Say so
  rather than silently dropping it**; the owner may disagree with your reading.

### 5. Output

- **Audit mode:** a findings list, each confirmed and classified. Hand it to
  `feature-definition` if it needs scoping, otherwise straight to
  `feature-work`. Note that the scope boundary and out-of-scope list are largely
  already settled by which findings were confirmed — that saves
  `feature-definition` re-asking. **This skill never fixes anything itself.**
- **Verify mode** (inside `feature-work`): pass or fail against what the change
  intended, naming exactly what you looked at. This is what gets cited instead
  of restating "regenerated and ran the suite" in prose on every card.

## When a committed baseline is the mechanism

Some projects' render path *is* a screenshot suite with committed PNG
baselines. Three extra rules apply there:

- **Regenerate against the real thing**, not against whatever is on disk. That
  is the whole reason step 1 says fresh.
- **Byte-identical baselines within one group are a finding**, almost always a
  test that isn't exercising the state it's named for. One such duplicate turned
  out to be a real bug, not a coincidence. Surface every one; don't silently
  accept the duplicate and move on.
- An intentional change means regenerating, **reviewing the new images by
  hand**, and committing them. The regeneration is not the review.

## What this is not

It doesn't fix anything (`feature-work`), doesn't scope work
(`feature-definition`), doesn't choose or apply a design system
(`design-system`), doesn't cover launching the app generally (`run`), and
doesn't replace the gate. It is the additional pass for anything with a visual
surface, not a substitute for the checks already there.
