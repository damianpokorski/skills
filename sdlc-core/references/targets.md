# Device targets and accessibility

Reference data. Read by `project-setup` when writing a profile, `repo-review`
when assessing one, and `visual-review` to know which surfaces to render and
what bar to hold them to.

A project declares **which targets it supports** and **which accessibility level
it holds**. Both go in `.claude/sdlc.md`. An undeclared target is the one that
breaks, because nothing renders it and nobody looks at it.

## Viewport tiers

Four tiers, with the thresholds that decide them. These are tested definitions,
not round numbers picked for tidiness:

| Tier | Threshold | Reference viewport |
| --- | --- | --- |
| **phone** | below the tablet threshold | 390 × 844 (Pixel 7) |
| **tabletPortrait** | shortest dimension ≥ 600dp, portrait | 834 × 1194 |
| **tabletLandscape** | shortest dimension ≥ 600dp, landscape | 1194 × 834 (iPad Pro 11 landscape) |
| **desktop** | width ≥ 1280px | 1440 × 900 |

Two reasons behind the thresholds, worth keeping:

- **600dp on the shortest dimension** matches Android's own `sw600dp` resource
  qualifier, so the app's idea of "tablet" agrees with the platform's. Shortest
  dimension, not width — otherwise a phone in landscape reads as a tablet.
- **Desktop is width-only and web-only.** There is no native desktop tier; a
  1280px-wide window is a browser. A viewport can satisfy both the tablet and
  the desktop test, so **order matters** — check desktop first, or a wide
  browser window resolves to tablet.

A project does not need all four. Declaring `phone, desktop` is a complete
answer; declaring nothing is not.

### A single breakpoint is fine

A project with one meaningful layout switch declares one — a single
`(max-width: 720px)` query separating a compact layout from the full one is a
legitimate target set, not an incomplete version of the four tiers. Say which it
is; don't imply tablet support that doesn't exist.

### Partial support is a declaration, not a gap

Where a tier has an initial pass rather than full parity, **say so in the
profile and name what is excluded**. "Phone has the main screens but not the
settings forms" is useful; silence reads as parity and sends the next change
building against an assumption that was never true.

## Custom targets

A fixed-pixel surface — a hardware display, a device key, an embedded panel —
is its own target with its own review size, and the viewport tiers do not apply.
Declare:

- **The exact pixel dimensions** of the drawable area, and the grid if there is
  one.
- **The review size, which is 1:1.** Things legible at 2× are illegible at true
  size. See `visual-review`.
- **Any font constraint.** A fixed small surface usually cannot rely on system
  font fallback; where glyph coverage is pinned, non-ASCII text must be verified
  present in the pinned fonts or drawn as a path instead.

A project can have both — a web surface on the tiers above and a custom device
target beside it. They get reviewed separately, at their own sizes.

## Accessibility

**WCAG 2.2 Level AA is the baseline for every project with a visual surface.**
Not aspirational, and not something to defer to a later pass — retrofitting
contrast and focus behaviour after the fact costs far more than building to it.
A project may declare **AAA**, in which case the stricter thresholds below
apply; it may not declare less than AA.

### What AA requires, concretely

The numbers worth knowing rather than looking up each time:

| Criterion | AA | AAA |
| --- | --- | --- |
| Text contrast (1.4.3 / 1.4.6) | **4.5:1** normal, **3:1** large | **7:1** normal, **4.5:1** large |
| Non-text contrast (1.4.11) | **3:1** for UI components and graphical objects | same |
| Target size (2.5.8 / 2.5.5) | **24 × 24** CSS px | **44 × 44** CSS px |
| Resize text (1.4.4) | up to **200%** without loss of content or function | same |

"Large text" means **≥ 24px**, or **≥ 18.66px when bold**. Below that it is
normal text and takes the 4.5:1 bar.

Note the target-size split: 24px is the AA minimum, 44px is AAA. **Platform
guidance is stricter than AA** — 44pt on iOS, 48dp on Android — so a native or
mobile-web surface should hold 44/48 regardless of which level it declares.
Taking the platform number is the simpler rule and is never wrong.

### The practices that make it hold

- **Interactive primitives require a label and a role.** Not optional, and not
  something to add when a test needs it.
- **Tests query by role and label**, never by test id or DOM structure. This is
  the rule that keeps accessibility from rotting: a change that breaks the
  accessible name breaks the test.
- **Cap font scaling** at a stated multiple (2× is the usual choice) so a
  layout degrades rather than shatters at large system font sizes.
- **Respect reduce-motion.** Also the reason a visual-regression suite should
  set it — an animation mid-flight is a flaky screenshot.
- **Colour is never the only signal.** A state shown only by hue is invisible to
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

The first two are automatable and belong in the gate. The third is not
replaceable by them.

## Deviating

A declared level below AA is not a deviation to record — it is not available.
Everything else here is: a target tier dropped, a custom review size, a font
scaling cap other than 2×, a partial-parity tier. Each goes in the profile, and
anything with a reason behind it goes in the decision log.
