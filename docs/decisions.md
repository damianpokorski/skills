# Decisions

The decision log for this repository, in the shape of `sdlc/templates/decision-entry.md`.

### D-1 — One plugin, not four

- **Status:** decided
- **Why:** all four were required, so the split bought nothing a consumer could
  choose; it cost a two-case citation convention, four lockstep version bumps,
  and a hooks and bin directory that could only live in one of them.
- **What lost:** keeping four with commit-SHA versioning, which would have
  removed the bumps and kept the convention.

### D-2 — The tool is zero-dependency Bun TypeScript

- **Status:** decided
- **Why:** a plugin is installed by copying, not by `bun install`, so a
  dependency would not be there; Bun runs TypeScript directly and is on every
  consumer on the stack through mise. A repo off the stack pins Bun itself;
  the README says so.
- **What lost:** bash and jq, which cannot parse markdown reliably; a bundled
  Node build, which adds a build step to a repository with none.

### D-3 — The lints read their schema from the templates

- **Status:** decided
- **Why:** a template and a lint that each hold the field list drift apart; one
  copy, parsed, cannot.
- **What lost:** a hand-written JSON schema beside each template, which would
  have been more precise and a second thing to keep true.

### D-4 — A repo deviates through `.claude/sdlc.json`, never by editing the plugin

- **Status:** decided
- **Why:** the whole point of the tool is to work against six repos that will
  keep changing; a rule disabled with a decision ID, an aliased label and an
  overriding template cover every deviation seen so far without an upstream
  change.
- **What lost:** a provider-agnostic card model with pluggable parsers, which is
  right for Jira or Trello and premature with one board in use. The board
  provider interface is the seam left for it.
- **Revisit when:** a consumer moves its cards off GitHub Projects.

### D-5 — Core profile labels cannot be dropped by a template override

- **Status:** decided
- **Why:** the skills read `Check (full)`, `Commit authority`, the decision-log
  path, the project number and the render command by name; a repo template that
  removes one breaks a skill silently.
- **What lost:** full template freedom, which would have made "override" mean "anything".

### D-6 — The gate cache is keyed on the tree, not the environment

- **Status:** gap
- **Why:** hashing HEAD, the tracked diff and untracked content is cheap and
  catches every change the agent makes; node_modules and global tools are not
  hashed.
- **What lost:** nothing yet; `--force` and `clean-verify` cover the cases the hash cannot.
- **Revisit when:** a cached pass is returned after an out-of-band install changed the result.

### D-7 — The repository's own backlog is still not on a board

- **Status:** gap
- **Why:** no board exists for it yet, and a file backlog is banned by its own
  rule, so remaining work lives in the review reports outside the repo.
- **Revisit when:** the next piece of work on this repository is scoped.

### D-8 — The coverage gate is waived here

- **Status:** deviation
- **Why:** the tool's tests are shape tests over fixtures and the hook tests are
  allow/deny tables; a line-coverage number over that says nothing the test
  names do not, and `mise run check` is the gate.
- **What lost:** an 80% floor via `bunfig.toml`, which would pass trivially or
  fail on glue code with no behaviour.
- **Revisit when:** the tool grows logic a fixture table cannot cover.

### D-9 — The plugin version is bumped by hand

- **Status:** deviation
- **Why:** a plugin is versioned by its manifest, and Claude Code only sees a
  new version when the field changes; semantic-release would write the field
  from commit history but has nothing to publish. CI fails a change under
  `sdlc/` that does not bump it, which is the enforcement the stack wants.
- **What lost:** commit-SHA versioning, which removes the bump and the control
  over when consumers update.

### D-10 — No Dependabot, PR template or CONTRIBUTING here

- **Status:** deviation
- **Why:** the only dependencies are the checks' dev tools; the repository has
  one maintainer and no external PRs yet; CLAUDE.md plus `mise run check` is
  the whole developer setup.
- **Revisit when:** a second contributor or a runtime dependency arrives.

### D-11 — Commit authority stays per item, and read-only repos skip the question

- **Status:** decided
- **Why:** most consumers are `read-only`, where Step 0 never asks and the
  machinery costs one sentence; the one `ask-per-item` repo uses it. Removing
  it would make every repo `read-only` and lose the only path to a committed
  handoff.
- **What lost:** a single `read-only` mode with no authority question, which
  is simpler and would have removed the one legitimate use.
- **Revisit when:** no consumer has used `ask-per-item` for a quarter.

### D-12 — The tool executes repo-controlled code where a mise task would

- **Status:** decided
- **Why:** `sdlc gate` runs the profile's gate command, `clean-verify` runs its
  install, and a `custom:` board provider is a module in the repo. That is the
  trust a repo already extends to its own `mise.toml` and hooks, and the tool
  never interpolates a profile value into a shell string (the lint resolves a
  command name with `Bun.which`, not with `bash -c`).
- **What lost:** a sandboxed runner, which would not run the project's own
  gate.
- **VERIFY:** that the Claude Code harness invokes the `verifier` agent by the
  bare name `verifier` when a skill says "delegate to the verifier agent";
  the documented form may be `sdlc:verifier`.

### D-13 — The four old plugin names are gone from the marketplace

- **Status:** amended 2026-12-30
- **Why:** the stubs existed so that a consumer still enabling an old name
  kept working until its settings were edited. Every consumer now enables
  `sdlc@damianpokorski` and nothing outside them has installed the plugin, so
  the stubs protected nobody and cost a listing of five plugins where there is
  one. The marketplace lists `sdlc` alone; `sdlc doctor` still reports an old
  name in a consumer's settings (D002).
- **What lost:** a soft landing for an install nobody has.
- **Revisit when:** never; a future rename ships as a major version, not a stub.
