# CI/CD and automation

Reference data. Read by `project-setup` when scaffolding a pipeline and
`repo-review` when assessing one.

The principle: **CI is a backstop for the hooks, not a substitute for them, and
not a second definition of correctness.** Everything CI runs should be a command
a developer can run locally by the same name. A check that only exists in a
workflow file is one nobody can reproduce when it fails.

## Formatting enforcement, in three layers

Formatting gets enforced at three points, each catching what the next would
otherwise surface too late. Most repos have the last two; **the first is the one
usually missing, and it is the one that saves the most review.**

| Layer | When | Behaviour |
| --- | --- | --- |
| **PostToolUse hook** | As a file is written | Formats it immediately. Never blocks |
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
            "command": "jq -r '.tool_input.file_path' | { read -r f; export PATH=\"./node_modules/.bin:$PATH\"; biome check --write --files-ignore-unknown=true \"$f\"; } 2>/dev/null || true",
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

- **`--files-ignore-unknown=true`** — a write to a `.md`, `.yaml` or anything
  Biome does not handle passes through instead of erroring.
- **`export PATH="./node_modules/.bin:$PATH"`** — runs the repo's pinned Biome,
  not whatever is installed globally. A different version reformats differently.
- **`2>/dev/null || true`** — never blocks a write. A formatter that can fail a
  file edit is worse than no formatter.
- **`jq -r … | { read -r f; … "$f"; }`** — the quoted variable form. Piping into
  unquoted `xargs` splits on spaces and silently skips any path containing one.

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

> **This reverses an earlier position.** These projects previously ran coverage
> as reporting-only, with "no coverage thresholds" stated as a deliberate
> non-goal. That is no longer the default. A project may still waive it, but it
> is now a recorded deviation rather than the norm — see the deviation list in
> `references/repo-structure.md`.

Four things about doing it well rather than performatively:

- **Per workspace, not a repo-wide average.** An average lets a thoroughly
  tested package carry an untested one, which is the opposite of what the gate
  is for.
- **Set it in the test runner's own config**, not as a shell pipeline parsing
  output — `coverageThreshold` in `bunfig.toml` for `bun:test`, the equivalent
  in Jest. The runner exits non-zero itself.
- **Don't chase the last twenty points with assertion-free tests.** A test that
  executes a line without asserting anything about it raises coverage and lowers
  the suite's value. If a module is hard to cover, that is usually a seam
  problem — see `references/style.md` on putting logic where it is testable.
- **Exempt what genuinely cannot be covered** — generated files, platform
  adapters that need real hardware, a thin entry point — by exclusion in config,
  with a comment saying why. An exclusion with a reason is fine; a threshold
  quietly lowered to match reality is not.

Where a project waives the gate entirely, keep coverage **reporting** on. The
number being visible is most of the value; the gate is the part that stops it
sliding.

## Dependency updates

**Dependabot, and this is already the established pattern** — the shape below is
drawn from what these repos already run, not proposed fresh.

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

The decisions inside it, each of which is doing work:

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
infrastructure). It is the same deal: non-blocking first, triage, then blocking.
A project with no IaC should not have it.

Both belong in CI rather than a hook — they are slower than a commit should be,
and their findings want a URL to discuss rather than a blocked terminal.

## Pull request template

`.github/pull_request_template.md`. None of these repos has one yet.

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
