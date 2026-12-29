# Board API recipes — curl

Runnable calls for everything the MCP server cannot do. **curl and `jq` only** —
no runtime, no package install, no per-repo script to keep in sync.

Everything marked **verified** was run against a real board on 2026-12-26.
Reads were exercised freely. One mutation, `updateProjectV2DraftIssue`, was
verified by a no-op round-trip: read a 9,477-byte body, write the identical
bytes back. That proves a write path without changing anything. The rest are
confirmed against the API schema only, and firing them creates or destroys real
cards.

## Prerequisites

- `curl` and `jq`.
- A PAT with the `project` scope in `GH_PROJECTS_TOKEN`. **Never echo it, never
  `set -x` a block containing it**, and don't paste it into a `--arg`.

## The rule: build with jq, post from a file

Always this shape. Never an inline `-d '{"query": "..."}'`:

```bash
jq -n --arg a "$A" --argjson n 3 '{query:"...", variables:{a:$a, n:$n}}' > /tmp/q.json
curl -sS -X POST https://api.github.com/graphql \
  -H "Authorization: bearer $GH_PROJECTS_TOKEN" \
  -H "Content-Type: application/json" \
  -d @/tmp/q.json
```

**This is correctness, not style.** Card titles and bodies contain backticks,
quotes, apostrophes and newlines — the same quoting minefield `prep-commit`
documents for commit messages. An inline JSON string gets those wrong silently,
and posts something other than what you wrote. `jq -n --arg` escapes every value
correctly by construction, and `-d @file` keeps the shell out of it entirely.

## The trap: a failed call returns HTTP 200

**Verified.** A GraphQL error comes back as `HTTP 200` with `curl` exiting `0`:

```
HTTP 200 · curl exit 0 · {"errors":[{"type":"NOT_FOUND",...}]}
```

So `curl --fail` catches nothing, and a script checking only exit codes will
report a mutation succeeded when it did not. **Check `.errors` on every call.**

A helper worth defining once per session:

```bash
gql() {  # gql <<<'{"query":"...","variables":{...}}'
  local body code
  body=$(curl -sS -w '\n%{http_code}' -X POST https://api.github.com/graphql \
    -H "Authorization: bearer $GH_PROJECTS_TOKEN" \
    -H "Content-Type: application/json" -d @-) || return 1
  code=${body##*$'\n'}; body=${body%$'\n'*}
  [ "$code" = 200 ] || { printf 'HTTP %s: %s\n' "$code" "$body" >&2; return 1; }
  jq -e '.errors' >/dev/null 2>&1 <<<"$body" && { jq '.errors' <<<"$body" >&2; return 1; }
  jq -e 'has("data") and (.data != null)' >/dev/null <<<"$body" \
    || { echo "$body" >&2; return 1; }
  jq '.data' <<<"$body"
}
```

**Checking `.errors` alone is not enough**, which is the same mistake one level
up from the one above. The failures that matter most are not GraphQL errors at
all and carry no `.errors` key:

| Response | With an `.errors`-only check |
| --- | --- |
| `{"message":"Bad credentials"}` (401) | prints `null`, returns **0** |
| `{"message":"You have exceeded a secondary rate limit"}` (403) | prints `null`, returns **0** |
| empty body (transport failure) | prints nothing, returns **0** |

A read-only PAT — the first thing the setup section tells you to get right —
therefore returns success from every mutation. In the bulk loop below that is
worse than a crash: `|| break` never fires, `null` lands in the resume file, and
a re-run skips by title and leaves cards that were never created recorded as
created. So check the status code, and check that `.data` is present and
non-null.

## Reading

### The project's node id — verified

Needed by every mutation. `user(login:)` for a personal account,
`organization(login:)` for an org — **querying the wrong root returns `null`
rather than an error**, so the symptom is "no such project" on a board that
plainly exists.

```bash
jq -n --arg login OWNER --argjson number N '{query:"
  query($login:String!,$number:Int!){
    user(login:$login){ projectV2(number:$number){ id title number } } }",
  variables:{login:$login,number:$number}}' | gql
```

### Fields and their real options — verified

**Run this rather than trusting any written-down column list.** It is the only
way to know what the board actually has.

```bash
jq -n --arg id "$PROJECT_ID" '{query:"
  query($id:ID!){ node(id:$id){ ... on ProjectV2 {
    fields(first:20){ nodes {
      ... on ProjectV2FieldCommon { id name dataType }
      ... on ProjectV2SingleSelectField { options { id name } } } } } } }",
  variables:{id:$id}}' | gql \
| jq -r '.node.fields.nodes[] | select(.name)
         | "\(.name)\t\(.dataType // "-")\t\(if .options then ([.options[].name]|join(",")) else "-" end)"'
```

### Cards with a field value — verified

`fieldValueByName` avoids resolving field ids for a simple read. Note the two
ids per card: `id` is the `PVTI_` item, `content.id` is the `DI_` draft.

```bash
jq -n --arg id "$PROJECT_ID" '{query:"
  query($id:ID!){ node(id:$id){ ... on ProjectV2 {
    items(first:100){ totalCount nodes {
      id
      content { ... on DraftIssue { id title } }
      fieldValueByName(name:\"Status\"){
        ... on ProjectV2ItemFieldSingleSelectValue { name } } } } } } }",
  variables:{id:$id}}' | gql > items.json

jq -r '[.node.items.nodes[].fieldValueByName.name // "NO STATUS"]
       | group_by(.) | map("\(length)\t\(.[0])") | .[]' items.json
```

Paginate with `items(first:100, after:$cursor)` and
`pageInfo{hasNextPage endCursor}` past 100.

## Writing

`updateProjectV2DraftIssue` is **verified**; the others are schema-confirmed
only. To prove the write path on a new board without side effects, do what was
done here: read a body and post the identical bytes back.

### Create a draft card

Returns the `PVTI_` item id. **A fresh card has no `Status`** and sits in the
board's "No Status" lane until one is set — capture the id and set it.

```bash
jq -n --arg p "$PROJECT_ID" --arg t "$TITLE" --rawfile b body.md '{query:"
  mutation($p:ID!,$t:String!,$b:String!){
    addProjectV2DraftIssue(input:{projectId:$p,title:$t,body:$b}){
      projectItem { id } } }",
  variables:{p:$p,t:$t,b:$b}}' | gql
```

**`--rawfile` is the point.** Write the body to a file and let `jq` read it —
multi-line markdown with backticks and quotes goes in untouched. Never pass a
card body as a shell string.

### Retitle or re-body a draft — verified

Takes the **`DI_` draft id, not the `PVTI_` item id**. Passing `PVTI_` fails
with `Could not resolve to a DraftIssue node` — which reads like a permissions
problem and is not. Both fields are optional; send only what changes.

```bash
jq -n --arg id "$DRAFT_ID" --rawfile b body.md '{query:"
  mutation($id:ID!,$b:String!){
    updateProjectV2DraftIssue(input:{draftIssueId:$id,body:$b}){
      draftIssue { title } } }",
  variables:{id:$id,b:$b}}' | gql
```

**There is no append.** To amend, read the current body first and write back the
edited string — **with `jq -j`, not `jq -r`**:

```bash
jq -n --arg id "$DRAFT_ID" '{query:"query($id:ID!){ node(id:$id){ ... on DraftIssue { title body } } }",variables:{id:$id}}' \
  | gql | jq -j '.node.body' > body.md
```

**Verified, and it bites silently.** `jq -r` appends a trailing newline the
stored body does not have. `--rawfile` posts it back, so the body grows a byte
per read-modify-write cycle, and a `cmp` against the original fails for no
visible reason. `jq -j` writes exactly what is stored. If a body has already
picked one up, `printf '%s' "$(cat body.md)"` strips trailing newlines before
the write.

### Set a single-select field (Status, Priority, Size)

Needs the field id and the **option id** — both from the fields query above.
Resolve them at call time; option ids change when a column is renamed.

```bash
jq -n --arg p "$PROJECT_ID" --arg i "$ITEM_ID" --arg f "$FIELD_ID" --arg o "$OPTION_ID" '{query:"
  mutation($p:ID!,$i:ID!,$f:ID!,$o:String!){
    updateProjectV2ItemFieldValue(input:{
      projectId:$p,itemId:$i,fieldId:$f,
      value:{singleSelectOptionId:$o}}){ projectV2Item { id } } }",
  variables:{p:$p,i:$i,f:$f,o:$o}}' | gql
```

For a one-off `Status` or `Title` change, the MCP's `update_project_item` takes
the option *name* and needs less ceremony. Prefer it where it applies.

### Delete a card

**Ask first.** Not reversible, and the body is often the only copy of the
reasoning.

```bash
jq -n --arg p "$PROJECT_ID" --arg i "$ITEM_ID" '{query:"
  mutation($p:ID!,$i:ID!){ deleteProjectV2Item(input:{projectId:$p,itemId:$i}){ deletedItemId } }",
  variables:{p:$p,i:$i}}' | gql
```

## Bulk work, resumably

For more than a handful of cards, drive the run from a data file, so you can
review the set before anything is sent. **Append each returned id as you go.**
If the run dies halfway, that file is the only record of what already exists,
and re-running blind duplicates cards.

```bash
# cards.json: [{"title":"...","bodyFile":"bodies/1.md","status":"Backlog"}, ...]
: > created.tsv
jq -c '.[]' cards.json | while read -r card; do
  title=$(jq -r '.title' <<<"$card"); bodyfile=$(jq -r '.bodyFile' <<<"$card")
  if cut -f1 created.tsv | grep -qxF "$title"; then continue; fi   # resumable
  id=$(jq -n --arg p "$PROJECT_ID" --arg t "$title" --rawfile b "$bodyfile" \
    '{query:"mutation($p:ID!,$t:String!,$b:String!){addProjectV2DraftIssue(input:{projectId:$p,title:$t,body:$b}){projectItem{id}}}",variables:{p:$p,t:$t,b:$b}}' \
    | gql | jq -r '.addProjectV2DraftIssue.projectItem.id') || break
  printf '%s\t%s\n' "$title" "$id" >> created.tsv
  sleep 0.75
done
wc -l < created.tsv
```

**The sleep is a rate limit, not politeness.** GitHub's content-creation
secondary limit is 80 requests per minute and 500 per hour, returned as HTTP 403
with a `Retry-After` header — so `sleep 0.2` (300/min) will trip it partway
through a large migration. At `0.75` a 60-card run stays inside it. Where a run
is larger than that, read `Retry-After` and back off rather than guessing.

Set `Status` afterwards per target value — the MCP's `update_project_items`
takes up to 50 items in one call and is the better tool for that half.

**Verify through a different path than the one that wrote.** After a curl
migration, read the result back with the MCP and tally per-column counts against
what you intended.
