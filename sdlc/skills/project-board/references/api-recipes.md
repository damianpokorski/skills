# Board API recipes

`sdlc board` implements every verb this file used to spell out: fields, items,
create, set a field, read and write a body, delete, bulk. It checks the HTTP
status, the `errors` key and a non-null `data` on every call, resolves option
ids by name at call time, and writes bodies byte-exact. Reach for the tool.

What remains here is the raw shape, for a query the tool does not have yet.
Build the request with `jq -n --arg` and post it from a file; never inline a
card body into a shell string, because titles and bodies carry backticks,
quotes and newlines.

```bash
gql() {  # gql <<<'{"query":"...","variables":{...}}'
  local body code
  body=$(curl -sS -w '\n%{http_code}' -X POST https://api.github.com/graphql \
    -H "Authorization: bearer $GH_PROJECTS_TOKEN" \
    -H "Content-Type: application/json" -d @-) || return 1
  code=${body##*$'\n'}; body=${body%$'\n'*}
  [ "$code" = 200 ] || { printf 'HTTP %s: %s\n' "$code" "$body" >&2; return 1; }
  jq -e '.errors' >/dev/null 2>&1 <<<"$body" && { jq '.errors' <<<"$body" >&2; return 1; }
  jq -e 'has("data") and (.data != null)' >/dev/null <<<"$body" || { echo "$body" >&2; return 1; }
  jq '.data' <<<"$body"
}
```

Three facts the helper encodes, each verified against a real board: a failed
GraphQL call returns HTTP 200 with `curl` exiting 0, so `--fail` catches
nothing; a bad token or a secondary rate limit returns a body with no `errors`
key, so that check alone passes a mutation that did nothing; and `jq -r`
appends a newline a stored body does not have, so a body read for a
read-modify-write cycle is extracted with `jq -j`.

The node ids: `user(login:)` or `organization(login:)` to reach
`projectV2(number:)`, and querying the wrong root returns `null` rather than an
error. A card is `PVTI_`; its draft content, where the body lives, is `DI_`;
`updateProjectV2DraftIssue` wants the `DI_`.

When adding a verb to the tool, the GitHub GraphQL schema has the mutation
names: `addProjectV2DraftIssue`, `updateProjectV2DraftIssue`,
`updateProjectV2ItemFieldValue`, `deleteProjectV2Item`, `createProjectV2Field`.
