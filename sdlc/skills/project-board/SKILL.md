---
name: project-board
description: Reads and writes a GitHub Projects v2 board through the sdlc board tool: list cards, create drafts, retitle or re-body them, move them between columns, set fields, run bulk migrations. Use whenever work needs filing on, reading from, or moving around a board, and before hand-rolling any Projects API call.
---

# GitHub Projects board operations

Which verb to reach for, and which ids look right but aren't. The runnable
calls are `sdlc board`; this skill is what to know before calling it.

A board's coordinates come from `.claude/sdlc.md`, never from here: owner,
owner type, project number, column names, fields in use. The tool reads them
from the profile. **Re-read them rather than trusting a value written down
anywhere**, and that goes double for ids.

## The verbs

| Need | Command |
| --- | --- |
| The fields and their real option names | `sdlc board fields` |
| Cards, with status | `sdlc board items [--status <name>] [--json]` |
| Create a draft card from a body file | `sdlc board create --title <t> --body <file> --status <name>` |
| Move a card | `sdlc board set-status --item <PVTI_> --status <name>` |
| Set another single-select field | `sdlc board set --item <PVTI_> --field <name> --value <option>` |
| Read a body, exact bytes | `sdlc board body get --draft <DI_> --out <file>` |
| Replace or append to a body | `sdlc board body put --draft <DI_> --body <file>` or `--append <file>` |
| Delete a card | `sdlc board delete --item <PVTI_> --yes` (ask the owner first) |
| Migrate many cards, resumably | `sdlc board bulk <cards.json>` |

The token is `GH_PROJECTS_TOKEN`, a PAT with the `project` scope at read **and**
write; a read-only PAT reads fine and then fails on the first mutation. The tool
falls back to `GITHUB_TOKEN`, which usually lacks the `project` scope, so set
the first. Never print either.

The tool checks three things on every call that a hand-rolled `curl` usually
does not: the HTTP status, the `.errors` key, and a non-null `.data`. A failed
GraphQL call returns HTTP 200, and a bad token or a secondary rate limit
returns a body with no `.errors` at all. [`references/api-recipes.md`](references/api-recipes.md)
keeps the raw queries for the case the tool does not cover.

## The id zoo

Mutations want node ids; reads return several. Mixing them up produces
`Could not resolve to a node` with no hint which argument was wrong.

| Prefix | What it identifies |
| --- | --- |
| `PVT_` | the project |
| `PVTI_` | a card (project item): move it, set its fields, delete it |
| `DI_` | the draft *content* behind a card: retitle it, change its body |
| `PVTF_` / `PVTSSF_` | a field / a single-select field |

**`PVTI_` and `DI_` are the pair most often confused**: move a card with the
`PVTI_`, change its text with the `DI_`. `sdlc board items` prints both.

## Traps the verbs are built around

- **A fresh card has no `Status`** and sits in the board's "No Status" lane
  until one is set; `create --status` sets it in the same call.
- **Option ids change when a column is renamed**, so the tool resolves names at
  call time. Prefer names everywhere; a rejected name means the column was
  renamed, so re-read the real options.
- **There is no append for a body.** `body put --append` reads the current body
  and writes the whole thing back, with no trailing newline added, so a
  read-modify-write cycle does not grow the body a byte each time.
- **Querying the wrong owner type returns `null`, not an error**, so the symptom
  is "no project #N" on a board that plainly exists. The profile's `Owner` line
  says `user` or `org`.
- **Group prefixes in titles are a convention, not a feature.** The board UI
  cannot filter on a prefix; a single-select field can, and has to be added by
  hand in the project settings.
- **Title length**: the column is single-line and unreadable past about 90
  characters. The detail goes in the body.

## Bulk work

`sdlc board bulk` implements the rules: every card in one data file first, so
the set is reviewed before anything is sent; re-runnable, skipping titles
already in the results file; each returned id appended as it is created, so a
run that dies halfway leaves a record; a pause between creations, because the
content-creation secondary limit is 80 per minute; and **verify through a
different path than the one that wrote**, by reading the board back afterwards.
Write provenance into the body at creation ("Migrated from TODO.md § 5") and
read it back when categorising later.

## Guardrails

- **Never create a repo issue to get something onto the board**, never propose
  converting drafts to issues or re-enabling a disabled tracker. On a public
  repo anything opened there is world-readable, and card bodies carry candid
  notes. The git guard denies `gh issue create`.
- **Board writes are the deliberate exception** to the repo-state prohibition,
  which still applies in full while you work the board.
- **Ask before deleting.** Not reversible, and the body is often the only copy
  of the reasoning. **Do not park dead work in `Done`**: `feature-definition`
  and `batch-work` read `Done` as evidence the capability shipped. Use a
  `Dropped` column where one exists, or a closing line in the body.
- **Don't invent columns or fields.** Ask.

## What this is not

It doesn't decide what belongs on the board (`card-contract` for the shape,
`feature-definition` for the thinking), doesn't track in-flight work (a
session todo list, per `feature-work`), and never touches repo state.
