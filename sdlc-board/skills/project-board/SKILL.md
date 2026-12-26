---
name: project-board
description: Read and write a GitHub Projects (v2) board — list cards, create draft cards, retitle or re-body them, move them between columns, set custom fields, and run bulk migrations. Use whenever work needs to be filed on, read from, or moved around a board, when a review finding needs parking, and before hand-rolling any GitHub Projects API call. Covers which calls the github-projects MCP server can and cannot make, the GraphQL mutations that fill the gaps, and the id and owner-type traps that produce misleading errors.
---

# GitHub Projects board operations

Which call to reach for, and the ones that look right but aren't. Written
against the `github-projects` MCP server plus direct GraphQL for what that
server can't do.

Everything marked **verified** was exercised against a real board. Everything
marked **per schema** comes from the tool definitions and is not confirmed by
use — treat it as a starting point, not a guarantee.

Deliberately repo-agnostic. The board's coordinates — owner, project number,
column names, which fields are in use — come from `.claude/sdlc.md`, not from
here. **Re-read them rather than trusting a value written down anywhere**, ids
especially.

## Setup, and the three things that silently break it

- **Token**: a PAT with the `project` scope, usually in `GH_PROJECTS_TOKEN`. A
  classic PAT needs `project` read **and** write — read-only reads fine and then
  fails on the first mutation. A fine-grained PAT needs the account-level
  "Projects" permission at read-and-write, which is separate from any repository
  permission. Never print or echo it.
- **Registration scope**: `claude mcp add` defaults to `local` scope, which binds
  the server to the **current working directory**. Adding it from `~` and then
  working in `~/projects/thing` means the tools never load. Use `--scope user`
  for machine-wide, or run the command from the repo root.
- **`${VAR}` in a header is expanded by the client at connect time**, from the
  environment the client process started in — not by the shell that ran
  `claude mcp add`. If the variable is unset at that moment, some clients persist
  the literal unexpanded string and others persist an empty header; either way
  the first call 401s. Export it in the shell profile, not just the current
  terminal.
- **New MCP servers connect at session start.** After adding one, restart the
  session before expecting its tools.

**Runnable calls are in
[`references/api-recipes.md`](references/api-recipes.md)** — curl and `jq`, for
everything the MCP cannot do. No runtime, no install, nothing per-repo to keep
in sync. Reach for those rather than hand-assembling an HTTP call or writing a
script in a project's own language; a per-repo board wrapper is duplication
waiting to happen, and the recipes exist so one isn't needed.

One trap that recipe file carries and this one must not omit: **a failed
GraphQL call returns HTTP 200 with `curl` exiting 0.** Only `.errors` reveals
it, so `curl --fail` catches nothing and an exit-code check reports success on a
mutation that did nothing. Verified.

## The tool surface, and its one trap

Three MCP tools, each dispatching on a `method` argument. **Reading and listing
are different tools** — this is the trap:

- `projects_list` — every plural method: `list_projects`,
  `list_project_fields`, `list_project_items`, `list_project_views`,
  `list_project_status_updates`.
- `projects_get` — only the singular ones: `get_project`, `get_project_field`,
  `get_project_item`, `get_project_view`.
- `projects_write` — `add_project_item`, `update_project_item`,
  `update_project_items`, `delete_project_item`, view and field creation.

Calling `list_project_fields` on `projects_get` fails with a bare
`unknown method`, which reads like the method doesn't exist at all. It does —
it's on the other tool.

If these appear only as deferred names, load them first:
`ToolSearch("select:mcp__github-projects__projects_list,mcp__github-projects__projects_get,mcp__github-projects__projects_write")`.

## Reading

| Need | Call |
| --- | --- |
| The project number and node id | `projects_list` → `list_projects` (**verified**) |
| Column options, custom fields, their ids | `projects_list` → `list_project_fields` (**verified**) |
| Cards, with field values | `projects_list` → `list_project_items` (**verified**) |
| One card or field in detail | `projects_get` → `get_project_item` / `get_project_field` (per schema) |
| Views, status updates | `projects_list` → `list_project_views` / `list_project_status_updates` (per schema) |

**`list_project_items` returns titles only unless you ask for fields.** Pass
`field_names: ["Status", "Priority"]` (resolved server-side) or `fields` with
numeric ids. Omitting both yields cards with no status, which reads exactly like
an unsorted board and sends agents hunting for a problem that isn't there.

```
method: list_project_items, project_number: <N>,
field_names: ["Status", "Priority"], perPage: 50
```

For a single card, `get_project_item` with `item_id` + `field_names` is the
cheapest read.

**Option ids are not stable, and neither are the names.** Renaming a column
changes the `Status` options. Resolve them through `list_project_fields` (or the
fields recipe) at call time; never hardcode an option id into a script, and
don't trust a column list written down in CLAUDE.md, a profile or a script's
type definition either.

Field ids are numeric (`465553145`); option ids are short hex strings
(`98236657`).

This is not hypothetical. A board has been found whose documented columns
included an `In progress` that the real board did not have — the same wrong list
repeated across a CLAUDE.md, a project profile and a script's `Status` union,
with a skill telling the agent to move cards into it. **Read the board.**

## The id zoo

Mutations want node ids; MCP methods mostly want numbers. Mixing them up
produces `Could not resolve to a node` with no hint about which argument was
wrong.

| Prefix | What it identifies | Where it comes from |
| --- | --- | --- |
| `PVT_` | the project | `list_projects`, or `projectV2 { id }` |
| `PVTI_` | a card (project item) | `addProjectV2DraftIssue`, `list_project_items` |
| `DI_` | the draft *content* behind a card | `content { ... on DraftIssue { id } }` |
| `PVTF_` | a field | `list_project_fields` |
| `PVTSSF_` | a single-select field specifically | same |

A returned item also carries `id`, a plain number (`356652501`) — which is what
`get_project_item`'s `item_id` wants.

**`PVTI_` and `DI_` are the pair most often confused: move a card with the
`PVTI_`, change its text with the `DI_`.**

## Writing

### What the MCP server can do

- **`update_project_item`** — one card, one field. Takes `item_id` (numeric) and
  `updated_field` as either `{"name": "Status", "value": "Done"}` or
  `{"id": 465553145, "value": "98236657"}`. The name form accepts option *names*
  for single-selects; the id form wants the option *id*. **It also sets
  `Title`** (`{"name": "Title", "value": "…"}`), which is not obvious from the
  method name — **verified** on a draft card. There is no equivalent for the
  body.
- **`update_project_items`** — the bulk path, up to 50 per call, **verified**.
  Each entry is `{"node_id": "PVTI_…"}`, `{"item_id": 123}`, or
  `{"item_owner", "item_repo", "issue_number"}`. The catch: **one
  `updated_field` applies to every item in the call.** Ideal for moving a batch
  of cards into a column; useless for setting distinct titles. Group the cards by
  target value and make one call per group.

  ```
  method: update_project_items, project_number: <N>,
  updated_field: { "name": "Status", "value": "Backlog - Improvements" },
  items: [{ "node_id": "PVTI_…" }, { "node_id": "PVTI_…" }]
  ```

  Returns a per-item `succeeded`/`failed` breakdown — read it rather than
  assuming. A `succeeded` only means the call was accepted.
- **`add_project_item`** — attaches an **existing** issue or PR (`item_type`,
  `item_owner`, `item_repo`, `issue_number`/`pull_request_number`). Per schema.
- **`delete_project_item`**, **`create_project`**, view CRUD,
  `create_project_status_update`, `create_iteration_field` — per schema.

For a single-select field the name form's `value` accepts **either** the
option's human-readable name (`"Backlog"`, `"Done"`, `"P0"`) **or** its option
id — both verified. Prefer the name: it reads correctly in the transcript and
doesn't go stale. If a name is rejected, the column may have been renamed —
re-read the real options rather than guessing.

### What it cannot do, and what to use instead

**`add_project_item` cannot create a card.** It only attaches something that
already exists. This is the single biggest trap: an agent asked to "add these 20
items to the board" will reach for it, fail, and often conclude it needs to
create issues first — which is usually wrong, and on a public repo leaks what
was meant to stay private.

**A draft's body is not a project field.** The field list is Title, Status,
Priority, Size and dates, with no Body among them — so no MCP method can write
one.

Both need GraphQL against `https://api.github.com/graphql`:

```graphql
# Create a draft card — verified.
# Returns the PVTI_ item id. A fresh card has NO Status, so it lands in the
# board's "No Status" lane until one is set — capture the id and set it.
mutation ($projectId: ID!, $title: String!, $body: String!) {
  addProjectV2DraftIssue(
    input: { projectId: $projectId, title: $title, body: $body }
  ) {
    projectItem { id }
  }
}

# Retitle or re-body a draft — verified.
# Takes the DI_ draft id, NOT the PVTI_ item id the create just returned.
# Passing PVTI_ fails with "Could not resolve to a DraftIssue node with the
# global id of 'PVTI_…'" — which looks like a permissions problem and isn't.
# Both title and body are optional; send only what's changing.
mutation ($id: ID!, $title: String!, $body: String!) {
  updateProjectV2DraftIssue(
    input: { draftIssueId: $id, title: $title, body: $body }
  ) {
    draftIssue { title }
  }
}

# Set a single-select field (e.g. Status) — verified
mutation ($projectId: ID!, $itemId: ID!, $fieldId: ID!, $optionId: String!) {
  updateProjectV2ItemFieldValue(
    input: {
      projectId: $projectId
      itemId: $itemId
      fieldId: $fieldId
      value: { singleSelectOptionId: $optionId }
    }
  ) {
    projectV2Item { id }
  }
}
```

**There is no append for a body.** To amend rather than replace, read the
current one first and write back the edited string:

```graphql
query ($id: ID!) { node(id: $id) { ... on DraftIssue { title body } } }
```

**Creating a custom field** — a single-select "Area", say — has no MCP method;
`create_iteration_field` is the only field-creation method exposed.
`createProjectV2Field` exists in GraphQL, or add it by hand in project settings.
Ask the owner rather than working around it.

**`gh project item-create <number> --owner <o> --title … --body …`** also
creates draft cards, and `gh project item-edit` sets fields. The lower-ceremony
route if `gh` is set up and authorised with `gh auth refresh -s project` — but
note these repos' own rules usually ban state-changing `gh` commands, and board
writes are the deliberate exception rather than a general permit.

## User-owned vs org-owned

A frequent dead end. GraphQL needs the right root:

```graphql
user(login: "someone")         { projectV2(number: 1) { … } }   # personal account
organization(login: "someorg") { projectV2(number: 1) { … } }   # organisation
```

Querying the wrong one returns `null` for the project rather than an error, so
the symptom is "no project #1 exists" on a board that plainly does. MCP methods
take `owner_type: "user" | "org"` and try both when it's omitted, so they mask
this — code written against MCP and then ported to GraphQL is where it bites.

## Bulk work

For anything past a handful of cards, drive it from a data file rather than
issuing dozens of tool calls. The runnable loop is in
[`references/api-recipes.md`](references/api-recipes.md); the rules it
implements:

1. Put the card definitions — title, body, target `Status`, any other field — in
   one data file so they can be reviewed before anything is sent.
2. **Make it re-runnable**: fetch existing titles first and skip matches. Far
   better than trying to undo a half-finished run.
3. Create them in a loop, appending each returned `PVTI_` id to a results file
   **as you go**. If the run dies halfway, that file is the only record of what
   already exists, and re-running blind would duplicate cards.
4. Set fields afterwards with `update_project_items`, one call per target value,
   reading the ids from that results file.
5. **Verify through a different path than the one that wrote.** After a curl
   migration, confirm with MCP reads, and tally the per-column counts against
   what you intended.

## Working patterns

- **Write provenance into the body at creation** (`Migrated from TODO.md § 5.
  Accessibility.`) and read it back when you need to categorise later. Beats
  re-parsing the source and matching on titles, which breaks the moment a title
  is truncated or edited.
- **Title length**: the board's title column is single-line; past roughly 90
  characters it's unreadable. Truncate the title, keep the full text in the body.
- **Group prefixes in titles** are a convention, not a feature — a prefix can't
  be grouped or filtered on in the board UI. A custom single-select "Area" field
  would do that properly, and has to be added by hand.

## Guardrails

- **Never create a repo issue to get something onto the board**, and never
  propose converting drafts into issues or re-enabling a disabled tracker. These
  repos are public, GitHub has no per-issue privacy, and card bodies carry
  candid internal notes — that is precisely why the backlog is a private board
  of drafts.
- **Board writes are the deliberate exception** to these repos' git/`gh`
  prohibition. That prohibition covers *repo* state — commits, pushes, PRs,
  issues, tags, releases — and still applies in full while working the board.
- **Ask before `delete_project_item`.** Removing a card is not reversible and
  the body is often the only copy of the reasoning. Moving it to `Done`, or
  leaving it and saying it's obsolete, is almost always what's actually wanted.
- **Don't invent columns or fields.** Ask.
- **Verify after writing** when the batch mattered.

## What this is not

It doesn't decide what belongs on the board — that's `definition-of-done` for
the shape and `feature-definition` for turning an idea into a card's worth of
thinking. It doesn't track in-flight work: steps inside a card live in a session
todo list (`feature-work`), never as cards. And it never touches repo state.
