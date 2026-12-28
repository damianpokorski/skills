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

A project does not need all four. Declare at least one: `phone, desktop` is a
complete answer.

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

**WCAG 2.2 Level AA is the baseline for every project with a visual surface.**
Build to it from the start. Retrofitting contrast and focus behaviour costs far
more than getting it right first.

A project may declare **AAA**, which applies the stricter thresholds below. No
project may declare less than AA.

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

- **Give every interactive primitive a label and a role.** Write them when you
  write the component, not when a test asks for them.
- **Tests query by role and label**, never by test id or DOM structure. This is
  the rule that keeps accessibility from rotting: a change that breaks the
  accessible name breaks the test.
- **Cap font scaling** at a stated multiple (2× is the usual choice) so a
  layout degrades rather than shatters at large system font sizes.
- **Respect reduce-motion.** Set it in the visual-regression suite too: an
  animation caught mid-flight is a flaky screenshot.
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

Automate the first two and put them in the gate. Nothing replaces the third.

## Deviating

You cannot declare below AA, so that is not a deviation — it is simply
unavailable.

Everything else here can be deviated from: a dropped target tier, a custom
review size, a font-scaling cap other than 2x, a partial-parity tier. Record
each in the profile, and record the reason in the decision log.
