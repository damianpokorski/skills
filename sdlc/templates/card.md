**Decisions:** <IDs from the decision log this is constrained by; omit the line if none>
**Surface:** <where it lands: a screen, module, route or device>
**Visual:** none | tokens only | changed existing | new states | new surface | new target tier
**Data:** none | <structures that change> — additive | structural | breaking
**Depends on:** nothing | <card titles>

## Why

<One to three sentences tied to a real constraint, not a restatement of the title.>

## In scope

- <One capability per bullet, written as what someone can do once it exists.>
- <Three to seven bullets. A bullet that could be its own card probably should be.>

## Out of scope

- <Confirmed with the owner, not assumed. An unwritten boundary is not a boundary.>

## Open questions

<Genuinely undesigned. Must be empty or absent at handover. Omit the section if none.>

## Options considered

<Omit the section if nothing is notable. One labelled line each:>

- Decided: <one line>
- Rejected: <one line>
- Risk: <one line>

## Acceptance Criteria

- **AC1:** <Observable, binary, independently checkable. A fix card's AC1 is the reproduction.>
- **AC2:** <A quality criterion follows one pattern: metric, threshold, condition, measurement method.>

[//]: # (A quality criterion follows one pattern, metric, threshold, condition, measurement method:)
[//]: # (visual: --error-fg measures at least 4.5:1 against --surface-card in both themes, from computed styles)
[//]: # (latency: first paint under 200ms at p95 over the 500-row fixture, measured by bun run bench:rows)
[//]: # (security: an unauthenticated GET /api/devices returns 401 and logs no token)
[//]: # (reflow: no horizontal scrolling at 320px, rendered at the compact tier)
[//]: # (Where Visual is not none, at least one criterion states a measurable accessibility)
[//]: # (property: a contrast ratio against a named surface, a target size with its gap, a focus)
[//]: # (indicator with its thickness and contrast change. Where Data is structural or breaking,)
[//]: # (the migration is its own criterion and its check names all five: a copy of real data,)
[//]: # (the bytes on disk, a second run that changes nothing, a halfway failure that leaves the)
[//]: # (original intact, and the agreed outcome for data that cannot be mapped.)

[//]: # (Everything below is appended at close, keeping everything above.)

## Shipped as

<The actual surface in one line: the config keys, action names or route someone would search for.>

## Settled during the build

<Open questions answered, options that turned out wrong.>

## Found while building

<A surprise, a gotcha, a premise that turned out false. The notes people come back for.>

## Verified by

- **AC1:** run · `<command>`
  red before: `<the failure it printed without the change, or the mutation that turned it red>`
  green after: `<the pass>`
- **AC2:** grep · `<pattern>` over `<the file set the criterion names>`
- **AC3:** read · `<the files>`
- Not checked: <what was deliberately not checked, and why>
