# CI/CD and automation

Reference data. Read by `project-setup` when scaffolding a pipeline and
`repo-review` when assessing one.

The principle: **CI is a backstop for the hooks, not a substitute for them, and
not a second definition of correctness.** Everything CI runs should be a command
a developer can run locally by the same name. A check that only exists in a
workflow file is one nobody can reproduce when it fails.

## Formatting enforcement, in three layers

Formatting gets enforced at three points, each catching what the next would
otherwise surface too late. The last two are the familiar ones; **the first is
the one usually missing, and it is the one that saves the most review.**

| Layer | When | Behaviour |
| --- | --- | --- |
| **PostToolUse hook** | As a file is written | Formats it immediately — formatter only, no lint fixes. Never blocks |
| **pre-commit hook** | At `git commit` | Formats staged files and re-stages them |
| **CI** | On push and PR | `biome ci .` — non-mutating, fails the build |

### Layer 1 — format on write

**`.claude/settings.json`, committed, not local** — it is a project convention,
not a personal preference:

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "jq -r '.tool_input.file_path' | { read -r f; \"${CLAUDE_PROJECT_DIR:-.}/node_modules/.bin/biome\" format --write --files-ignore-unknown=true \"$f\"; } || true",
            "statusMessage": "Formatting with Biome..."
          }
        ]
      }
    ]
  }
}
```

**Why it earns its place**, and the reason is about review rather than tidiness:

- **Without it, formatting diffs surface at commit time**, mixed into the review
  of the actual change — so the owner reads a diff that is half real work and
  half whitespace, which is exactly when a real defect gets waved through.
- **Worse, the pre-commit hook rewrites files *after* the diff was read.** What
  was reviewed and what gets committed are then not the same bytes. Formatting at
  write time removes that gap entirely.
- **A hook binds; an instruction does not.** An agent told "run the formatter"
  forgets, or runs it at the end over everything. A `PostToolUse` hook cannot
  forget — the harness runs it, not the model. Prefer the hook over a sentence in
  CLAUDE.md asking for the same thing.

Four details in that command are load-bearing:

- **`format`, not `check`.** `biome check --write` applies safe **lint fixes and
  import sorting** as well as formatting, so it rewrites the code the model just
  wrote — `let x = 1` becomes `const x = 1` — after the write returned. That
  leaves the model's view of the file stale, so the next edit against remembered
  text fails or lands in the wrong place. A lint fix is a reviewable change, not
  a write-time one. Keep it at the pre-commit and CI layers.
- **`--files-ignore-unknown=true`** — a write to a `.md`, `.yaml` or anything
  Biome does not handle passes through instead of erroring.
- **An absolute path to the binary**, not a relative directory on `PATH`.
  `export PATH="./node_modules/.bin:$PATH"` resolves against the hook's working
  directory, so it silently falls back to a global Biome — a different version
  reformats differently — and a relative `PATH` entry is an execution vector in
  any tree whose cwd you do not control. `bunx --bun biome` is the other correct
  answer where the binary's location varies.
- **`|| true` and nothing more.** Never block a write; a formatter that can fail
  an edit is worse than no formatter. But **don't add `2>/dev/null`** — it
  discards the warnings Biome prints about the file, which is the one signal that
  the write needs attention.

`jq -r … | { read -r f; … "$f"; }` is the quoted-variable form, which beats
piping into unquoted `xargs`. Note it is not complete protection: under the
default `IFS`, `read -r` still strips leading and trailing whitespace from the
path.

Where a project's formatter is not Biome, swap the command and keep the shape.

## The pipeline shape

One workflow for CI, a separate one for release, gated on CI passing.

**A single sequential job**, deliberately — not a matrix and not parallel jobs,
at this scale. Splitting buys minutes and costs the ability to read a failure at
a glance. Revisit when the suite is genuinely slow, not before.

Order, each step earning its place:

1. **Checkout**, then **read the tool versions from `mise.toml`** and install
   exactly those. `mise.toml` is the single source of truth; CI reading its own
   pinned copy is how local and CI drift apart silently.
2. **Fail fast on version drift.** A small script that compares
   `package.json`'s `packageManager`, any `Dockerfile` base-image pin, and the
   workflow's own runtime against `mise.toml`, and exits non-zero if they
   disagree. This catches the class of bug where CI passes on a version nobody
   develops against.
3. **Cache** the package manager's store and any browser binaries, keyed on the
   lockfile.
4. **Install with the lockfile frozen.** A CI install that is allowed to resolve
   a different tree is not testing what will ship.
5. **Types**, then **lint** (the non-mutating, CI form — `biome ci .`, which
   fails on formatting as well as rules).
6. **Unit tests, with the coverage gate** — see below.
7. **Drift checks** for anything generated and committed: an OpenAPI spec, a
   built `dist/`, a schema. Regenerate and fail on any diff. These are backstops
   for a pre-commit hook that only protects people who installed it.
8. **Build.**
9. **E2E and visual regression**, browsers installed with their system deps.
   Upload the report as an artifact **on failure only**.
10. **Build the container and smoke-test it** — run it, poll its health endpoint
    until healthy or fail after a bounded wait, tear it down. Building an image
    proves it compiles; running it proves it starts, and those fail separately.

Two repo-level settings that are easy to omit and worth having:

- **Pin every third-party action to a full commit SHA**, with the version as a
  trailing comment. A tag is mutable; a SHA is not.
- **A `concurrency` group that cancels superseded runs on the same ref**, so a
  rapid series of pushes doesn't queue five obsolete runs.

## Coverage

**Line coverage of 80% or better, enforced in CI**, per workspace that has
tests. Below that the build fails.

A project may waive the gate, but waiving it is a recorded deviation rather
than the norm. See the deviation list in `repo-structure.md`.

Five things about doing it well rather than performatively:

- **Per workspace, not a repo-wide average.** An average lets a thoroughly
  tested package carry an untested one, which is the opposite of what the gate
  is for.
- **Set it in the test runner's own config**, not a shell pipeline parsing
  output. Use `coverageThreshold` in `bunfig.toml` for `bun:test`, or the Jest
  equivalent. The runner then exits non-zero by itself.
- **Check whether your runner's threshold is per-file or aggregate.** They
  differ, and the difference decides whether an 80% gate is even reachable:
  - **`bun:test` checks per file.** One thin wrapper with an uncovered method
    fails a gate the workspace passes at 99%. Specifying one key also defaults
    the others to the same value, so `lines = 0.80` silently demands 80%
    *functions* too. Set `functions = 0.0` to report functions without gating
    them.
  - **Jest checks the aggregate** under `coverageThreshold.global`. Watch
    `collectCoverageFrom` instead: without it Jest counts only files a test
    imported, which flatters the number by narrowing the denominator. Set it to
    the whole source tree, and exclude barrel `index.ts` re-exports — a file
    with no statements of its own reads as 0% and is a false negative.
- **Don't chase the last twenty points with assertion-free tests.** A test that
  executes a line without asserting anything about it raises coverage and lowers
  the suite's value. If a module is hard to cover, that is usually a seam
  problem — see `style.md` on putting logic where it is testable.
- **Exempt what genuinely cannot be covered**, by excluding it in config with a
  comment saying why. Generated files, platform adapters that need real
  hardware, and a thin entry point all qualify. An exclusion with a reason is
  fine. A threshold quietly lowered to match reality is not — and neither is
  excluding most of the source tree to clear the bar.

Where a project waives the gate entirely, keep coverage **reporting** on. The
number being visible is most of the value; the gate is the part that stops it
sliding.

## Dependency updates

**Use Dependabot.** The configuration below is drawn from what already runs in
practice, not proposed fresh.

```yaml
version: 2
updates:
  - package-ecosystem: "github-actions"   # not just the package manager
    directory: "/"
    schedule: { interval: "weekly" }
    cooldown: { default-days: 7 }
    commit-message: { prefix: "ci" }
    groups:
      actions-minor-patch: { update-types: ["minor", "patch"] }
      actions-major:       { update-types: ["major"] }

  - package-ecosystem: "bun"              # or npm, pnpm, cargo, pip
    directory: "/"
    schedule: { interval: "weekly" }
    cooldown: { default-days: 5 }
    open-pull-requests-limit: 3
    commit-message: { prefix: "chore", include: "scope" }
    groups:
      deps-minor-patch: { update-types: ["minor", "patch"] }
      deps-major:       { update-types: ["major"] }
```

Every decision in that file is doing work:

- **Cover `github-actions` too.** Pinned SHAs don't update themselves, and a
  stale action is the thing nobody notices for a year.
- **Group minor and patch separately from majors.** Minor/patch can be
  auto-merged once CI passes; **a major gets one PR to eyeball**, because a
  major is where the breaking change lives.
- **`cooldown`** holds a release for a few days, which is how you avoid being
  the one who finds the bad publish.
- **Auto-merge only what CI actually exercises.** An action used solely in
  `release.yml` is not covered by CI on the PR, so auto-merging its bump tests
  nothing. Say so in a comment next to the group.
- **Every `ignore` entry carries a comment saying why**, and what to do instead.
  An unexplained ignore becomes permanent.

## Security and quality scanning

Add these where they have something to scan. Both are recommendations, not
universals — a tool that reports nothing on every run teaches people to ignore
its output.

**Semgrep** — for anything handling untrusted input, authentication, subprocess
execution or templating. Start non-blocking on a ruleset you have actually read,
triage the output once, then make it blocking. A scanner added as blocking on
day one gets disabled in week two.

**Checkov** — for any project that deploys infrastructure as code (Terraform,
CloudFormation, Kubernetes manifests, a Helm chart, Dockerfiles as
infrastructure). Same approach: non-blocking first, triage, then blocking. A
project with no IaC should not have it.

Both belong in CI rather than a hook — they are slower than a commit should be,
and their findings want a URL to discuss rather than a blocked terminal.

## Pull request template

`.github/pull_request_template.md`. Frequently absent — check rather than
assume.

The constraint that shapes it: **cards are draft issues with no number**, so
`Fixes #12` auto-linking is unavailable. The card is referenced by title.

```markdown
## Card

<!-- The board card's title, verbatim. Drafts have no number, so there is no
     Fixes #N to use. "None — " plus a reason is a valid answer. -->

## What changed

<!-- One or two sentences. The diff shows what; this says why. -->

## Release impact

<!-- Which version bump the commits in this PR will cut: major / minor / patch /
     none. If that isn't what you expected, the commit types are wrong. -->

## Checks that CI cannot do

- [ ] Visual surface looked at, at review size, in both themes — or n/a
- [ ] Nothing from the card's **Out of scope** crept in
- [ ] Card body updated with what shipped, what got settled, what was found
- [ ] Card moved to `Done`
- [ ] Anything settled that outlives this change is in the decision log

## Notes for the reviewer

<!-- Anything surprising: a premise that turned out false, a deliberate
     shortcut, something you want argued with. Delete if none. -->
```

Three notes on it:

- **The checklist is only the things CI cannot check.** Duplicating the gate as
  checkboxes trains people to tick without reading. Every box here is a human
  judgment.
- **Release impact is a real question**, not ceremony — the commit types decide
  the version, and a release the owner expected and did not get is the confusing
  outcome.
- **No attribution section.** Commit messages and PR bodies carry no
  `Co-Authored-By`, no "Generated with", nothing equivalent.

## Deploys

**An agent never triggers a deploy** — no deploy CLI, no manually firing a
workflow — even where the credentials are present and configured.

This is about the agent's own actions, not about disabling automation. A
pipeline that deploys on its own designed trigger, such as a real merge to the
default branch, is expected to keep working exactly as built. The owner's merge
causing a deploy is normal CI/CD; the agent causing one is not.

## Deviating

The pipeline shape, the coverage gate, dependabot and the PR template are
defaults. Any of them can be dropped — in the deviation list, with a reason.
Semgrep and Checkov are conditional recommendations rather than defaults, so
*not* having them where they don't apply is not a deviation and needs no entry.
