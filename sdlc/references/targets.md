# Device targets and accessibility

Reference data; consulted, not followed. README.md says which skills read it.

A project declares **which targets it supports** and **which accessibility level
it holds**. Both go in `.claude/sdlc.md`. An undeclared target is the one that
breaks, because nothing renders it and nobody looks at it.

## Viewport tiers

The tiers, with the thresholds that decide them. These are tested definitions,
not round numbers picked for tidiness:

| Tier | Threshold | Reference viewport |
| --- | --- | --- |
| **compact** | the narrowest supported width | 320 × 568 |
| **phone** | below the tablet threshold | 390 × 844 (Pixel 7) |
| **tabletPortrait** | shortest dimension ≥ 600dp, portrait | 834 × 1194 |
| **tabletLandscape** | shortest dimension ≥ 600dp, landscape | 1194 × 834 (iPad Pro 11 landscape) |
| **desktop** | width ≥ 1280px | 1440 × 900 |

Three reasons behind the thresholds, worth keeping:

- **600dp on the shortest dimension** matches Android's own `sw600dp` resource
  qualifier, so the app's idea of "tablet" agrees with the platform's. Shortest
  dimension, not width — otherwise a phone in landscape reads as a tablet.
- **Desktop is width-only and web-only.** There is no native desktop tier; a
  1280px-wide window is a browser. A viewport can satisfy both the tablet and
  the desktop test, so **order matters** — check desktop first, or a wide
  browser window resolves to tablet.
- **320px is a criterion, not a taste.** 1.4.10 Reflow requires content to work
  at **320 CSS px** wide with no two-dimensional scrolling, and it is also what
  400% zoom resolves to on a desktop viewport. A project that declares `phone`
  at 390px as its narrowest tier passes every declared tier and still fails AA,
  which is why `compact` exists as a tier rather than as advice.
  Overflow lives between 320 and 390.

A project does not need all of them. Declare at least one: `phone, desktop` is a
complete answer. **Declare `compact` too wherever the surface is reachable in a
browser**, since 1.4.10 applies there whether or not a tier is named for it.

### A single breakpoint is fine

A project with one meaningful layout switch declares one. A single
`(max-width: 720px)` query, separating a compact layout from the full one, is a
complete target set in its own right. It is not a partial version of the four
tiers. Say which it is, so the profile doesn't imply tablet support that
doesn't exist.

### Partial support is a declaration, not a gap

Where a tier has an initial pass rather than full parity, **say so in the
profile and name what is excluded**. "Phone has the main screens but not the
settings forms" is useful. Silence reads as full parity, so the next person
builds against a guarantee that was never there.

## Custom targets

A fixed-pixel surface is its own target, with its own review size. The viewport
tiers do not apply. Examples: a hardware display, a device key, an embedded
panel. Declare three things:

- **The exact pixel dimensions** of the drawable area, and the grid if there is
  one.
- **Review at 1:1.** What is legible at 2x is illegible at true size. See
  `visual-review`.
- **Any font constraint.** A small fixed surface usually cannot fall back to
  system fonts. Where the font set is pinned, check each non-ASCII character is
  present in those fonts, or draw it as a path instead.

A project can have both: a web surface on the tiers above, and a custom device
target beside it. Review them separately, each at its own size.

## Accessibility

**WCAG 2.2 Level AA is the baseline for every project with a visual surface, and
no project may declare less.** Build to it from the start. Retrofitting contrast
and focus behaviour costs far more than getting it right first.

**Declaring AAA is not "AA with stricter numbers".** Level AAA adds roughly
thirty-one further success criteria, most of which are not thresholds at all —
1.4.8 Visual Presentation (line length, line and paragraph spacing,
user-selectable colours, 200% with no horizontal scrolling), 1.4.9 Images of
Text, 2.1.3 Keyboard with no exception, 2.2.3 No Timing, 2.3.3 Animation from
Interactions, 2.4.8 Location, 2.4.9 Link Purpose, 2.4.10 Section Headings,
2.4.12 and 2.4.13, 2.5.6, the 3.1.3–3.1.6 language set, 3.2.5, 3.3.5, 3.3.6,
3.3.9 and the 1.2.6–1.2.9 media set. W3C itself advises against requiring AAA as
a blanket policy, because it is not achievable for all content.

So **declare "AA, plus the AAA criteria we actually hold", naming them**, rather
than `AAA` as a bare level. A profile claiming a level nothing checks is the
"asserted, not enforced" finding `repo-review` exists to catch, one level up.
The stricter *numbers* for the criteria below are still worth knowing, and are
in the table.

### What AA requires, concretely

The numbers worth knowing rather than looking up each time:

| Criterion | AA | AAA |
| --- | --- | --- |
| Text contrast (1.4.3 / 1.4.6) | **4.5:1** normal, **3:1** large | **7:1** normal, **4.5:1** large |
| Non-text contrast (1.4.11) | **3:1** for UI components and graphical objects | no AAA counterpart exists |
| Target size (2.5.8 / 2.5.5) | **24 × 24** CSS px | **44 × 44** CSS px |
| Resize text (1.4.4) | up to **200%** without loss of content or function | AAA adds **1.4.8**, which is stricter |
| Focus indicator (2.4.7 / 2.4.13) | **visible**, and not entirely hidden by other content (2.4.11) — no size or ratio required | **2 CSS px** minimum perimeter and a **3:1** contrast change between focused and unfocused |

"Large text" means **≥ 24px**, or **≥ 18.66px when bold**. Below that it is
normal text and takes the 4.5:1 bar.

Note the target-size split: 24px is the AA minimum, 44px is AAA. **Platform
guidance is stricter than AA** — 44pt on iOS, 48dp on Android — so a native or
mobile-web surface should hold 44/48 regardless of which level it declares.
Taking the platform number is the simpler rule and is never wrong.

**2.5.8 is not a flat 24px minimum**, and reading it as one produces false
failures on compact UIs. Two of its exceptions carry real weight:

- **Spacing.** An undersized target conforms if a 24px-diameter circle centred
  on its bounding box does not intersect **another target, or the circle for
  another undersized target**. The asymmetry matters: a neighbour that is already
  24px or larger gets no circle, so against it the test is circle-versus-bounding
  box. Two undersized targets — a row of 20 × 20 icon buttons at 8px gaps —
  **pass**, because their centres are 28px apart and the circles do not touch. A
  20 × 20 button 2px from a 48 × 48 one **fails**, because the small one's circle
  reaches 2px past its box and into the large one's bounding box. Enlarging them
  "to fix the violation" is
  the wrong change, and usually breaks the layout at phone width.
- **Inline.** A target whose size is constrained by the line-height of
  surrounding text is exempt. Links in prose are otherwise unfixable.

The practical consequence: **size alone does not decide it.** Measure the box
*and* the gap to the nearest neighbour, from computed styles rather than from a
screenshot, which is the one accessibility property that is trivial to compute
and genuinely hard to eyeball.

### The practices that make it hold

- **The only quantified focus requirement is 2.4.13, and it is AAA.** At AA,
  2.4.7 asks for "visible" and 2.4.11 for "not entirely hidden", neither of which
  is a number. So a criterion that says "a focus treatment" is unwriteable as a
  binary check unless it borrows AAA's two figures — which is the recommended
  move, because they are the only ones that exist.
- **Keyboard operability is not covered by any mechanism below.** 2.1.1
  Keyboard, 2.1.2 No Keyboard Trap and 2.4.3 Focus Order are all **Level A**,
  which AA requires. Contrast tests cannot see them, `axe` cannot detect a
  keyboard trap or focus order, and a static render focuses nothing. They are
  reached only by `visual-review`'s operate pass, or not at all.
- **Give every interactive primitive a label and a role** (4.1.2). Write them
  when you
  write the component, not when a test asks for them.
- **Tests query by role and label**, never by test id or DOM structure. This is
  the rule that keeps accessibility from rotting: a change that breaks the
  accessible name breaks the test.
- **Reflow to whatever scale the user asked for.** Their font size is an
  accessibility setting, not a hint — iOS Dynamic Type's accessibility sizes go
  well past 2×, and `maximum-scale=1` or `user-scalable=no` on the web fails
  1.4.4 outright. What makes this survivable is the layout, not a ceiling: no
  fixed heights on anything holding text, `min-height` rather than `height`,
  wrapping rather than truncation. **A cap is a last resort and a recorded
  deviation**, never a default — it is the one mitigation here that works by
  overriding the user.
- **Respect reduce-motion.** Set it in the visual-regression suite too: an
  animation caught mid-flight is a flaky screenshot.
- **Colour is never the only signal** (1.4.1). A state shown only by hue is
  invisible to
  a colourblind reader and to a greyscale print.
- **Focus must be visible and not obscured** (2.4.7, and 2.4.11 new in 2.2).
  Easy to lose when a sticky header or a drawer overlays the focused element.

### Enforce it, don't assert it

Three mechanisms, in rough order of value:

1. **Contrast tests over the token set.** Every foreground/background pair the
   system permits, asserted against the declared ratio, in both themes. Cheap,
   fast, and catches the problem at the source rather than per-screen.
2. **`axe` in the e2e suite**, run across both colour modes. Catches the
   structural failures — missing names, bad roles, heading order.
3. **Looking at it.** `visual-review` at the declared targets. Light palettes
   have caught contrast problems that dark ones hid, which is why both ends get
   rendered.

Automate the first two and put them in the gate. Nothing replaces the third.

## Deviating

**AA is a floor, and a floor is not a deviation.** A project does not record
"we chose A" — there is no such option. What a project *can* record is that a
surface has nothing for the bar to apply to: a one-bit display, a headless
service, a hardware panel with no addressable colour. That is
`Accessibility: n/a — <why>` with a decision ID, and it is an exemption rather
than a lower level. Say it once so `repo-review` stops re-raising it every run.

Everything else here can be deviated from: a dropped target tier, a custom
review size, a font-scaling cap, a partial-parity tier. Record each in the
profile, and record the reason in the decision log.
