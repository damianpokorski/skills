# Why visual-review exists

The defect class this procedure catches is **a correct program drawing the
wrong picture**: a buffer numerically right and visually wrong, two elements
each at their intended coordinates and crossing, a resolver returning a valid
file that is the wrong one, a frame with correct geometry and a default fill.
Every assertion an automated check can make about any of these is true, so none
of them sees it. Contrast tests over the token set and `axe` in the suite are
cheaper and belong in the gate; they catch the structural failures. Looking is
the third mechanism, and the only one for this class.

## Why 1.0, and why both themes

What is legible at 2× is illegible at true size, and what looks fine with one
dataset collapses with another. Light palettes have shown contrast problems
dark ones hid, so both ends get rendered whenever colour changed.

## Why the operate pass

Three Level A criteria, required by the AA floor every project declares, are
reachable no other way: 2.1.1 Keyboard, 2.1.2 No Keyboard Trap and 2.4.3 Focus
Order. Contrast tests cannot see them, `axe` cannot detect a keyboard trap or a
focus order by design, and a still image has nothing focused in it.

## Why a rendering difference is a lead, not a finding

A launcher showing `?` for an app that genuinely isn't installed, a `<tag>` in
a title rendering escaped, an alignment already right in source: each looked
wrong in the render and was correct. Reporting it would have cost a scoping
pass. Read the code that produced the pixels before keeping the finding.
