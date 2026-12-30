# CI/CD and automation

Reference data; consulted, not followed. README.md says which skills read it.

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

**The `sdlc` plugin ships this layer** as a `PostToolUse` hook that runs the
project's own Biome on each written file wherever a `biome.json` exists. A repo
on the stack has nothing to copy. A project on another formatter adds its own
hook to the committed `.claude/settings.json` with the same shape: match
`Write|Edit`, run the formatter (never a lint fix: `biome check --write` applies
semantic changes, `format --write` does not), pass unknown file types through,
call the binary by absolute path (a relative `PATH` entry resolves against the
hook's cwd and falls back to a global copy), and end with `|| true` so a
formatter can never block a write. Both forms leave the model's view of the
file stale: **re-read a file after the hook has touched it** before editing
remembered text.

## The pipeline shape

`templates/ci/ci.yml` is the shape as a file. One workflow for CI, a separate
one for release, gated on CI passing.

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
  rapid series of pushes doesn't queue five obsolete runs. **CI only.** On a
  release or deploy workflow set `cancel-in-progress: false` — cancelling one
  of those mid-flight is how a half-published release happens.

## Workflow hardening

A few lines that cost nothing and are absent far more often than they are
declined. The first strictly dominates SHA-pinning third-party actions, which is
the one most people do first.

```yaml
permissions:
  contents: read          # at workflow scope; elevate per job, not globally

jobs:
  check:
    timeout-minutes: 15   # the default is six hours
    steps:
      - uses: actions/checkout@<sha>
        with:
          persist-credentials: false
```

- **`permissions:` at workflow scope.** Without it the job's `GITHUB_TOKEN`
  carries the repository default — frequently write-all — into every action the
  job runs, pinned or not. `release.yml` elevates what it needs in the one job
  that needs it (`contents: write`, `id-token: write` for provenance), never at
  the top.
- **`timeout-minutes` on every job.** A hung browser or container step otherwise
  burns the full default.
- **`persist-credentials: false` on checkout**, unless a later step genuinely
  pushes.
- **A dependency audit in the gate** — `bun audit`, or the ecosystem's
  equivalent. Semgrep covers the code and Checkov covers the infrastructure;
  **nothing here covers a known CVE in a transitive dependency**, which is the
  commonest way a vulnerability actually arrives. This matters more given the
  auto-merge rule below: merging minor and patch bumps unattended with no audit
  step in the PR's own run is the one combination worth refusing. Make
  auto-merge conditional on it.

## Coverage

**Line coverage of 80% or better, enforced in CI**, in every workspace that has
tests. Below that the build fails. Whether "80%" is a per-file floor or an
aggregate depends on the runner, and the profile's `Coverage gate` field says
which this project chose.

**On this stack that figure is a per-file floor, and choose it as one.** Verified
on Bun 1.4.2: `coverageThreshold` is checked **per file**, so `lines = 0.80`
demands every file reach 80% — an aggregate of 94% with one thin wrapper at 25%
exits 1. There is no per-workspace aggregate knob. A per-file floor is materially
stricter than an 80% average, so either accept that reading and keep a short,
commented exclusion list, or compute the aggregate from the lcov report in the
task and leave `coverageThreshold` unset. Pick one and say which in the profile;
what fails is lowering the number to match reality.

A project may waive the gate, but waiving it is a recorded deviation rather
than the norm. See the deviation list in `authority.md`.

Five things about doing it well rather than performatively:

- **Per workspace, not a repo-wide average.** An average lets a thoroughly
  tested package carry an untested one, which is the opposite of what the gate
  is for. Note the runner goes one step further and gates per *file* — see
  above, and decide which of the two you are actually enforcing.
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

**Use Dependabot**, from `templates/ci/dependabot.yml`. Every decision in that
file is doing work:

- **Cover `github-actions` too.** Pinned SHAs don't update themselves.
- **Group minor and patch; leave majors ungrouped.** Minor/patch can auto-merge
  once CI passes. A major gets one PR to eyeball, and a group opens **one PR per
  group**, so grouping majors batches every breaking bump into one PR, the
  hardest possible thing to bisect. This trades against
  `open-pull-requests-limit`, which counts the group PR too; leave room for the
  majors.
- **`cooldown`** holds a release for a few days. It is odds, not a control, and
  does nothing against a deliberately malicious minor, which is why the audit
  step above is a precondition for auto-merge.
- **`chore` is the wrong prefix where the repo publishes anything.**
  `chore(deps):` cuts no release, so an auto-merged patch that fixes a CVE in a
  shipped dependency never reaches a consumer; the template uses `fix` for
  production dependencies and `chore` for development ones.
- **Auto-merge only what CI actually exercises.** An action used solely in
  `release.yml` is not covered by CI on the PR.
- **Every `ignore` entry carries a comment saying why.**

**Evaluating a major.** A major bump is a card, not a merge: `feature-work`
with the changelog as the card body, `Data: none` unless the dependency owns a
data shape, and the gate plus the visual pass as the criteria. Where the
changelog names a removed API the repo uses, the compatibility call (dual-read,
pin, or migrate) is settled at scoping, not discovered when the build goes red.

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

`templates/ci/pull_request_template.md`, copied to
`.github/pull_request_template.md`. Frequently absent; check rather than assume.
Three things shape it: cards are draft issues with no number, so the card is
referenced by title and `Fixes #N` is unavailable; the checklist holds only the
things CI cannot check, because duplicating the gate as checkboxes trains people
to tick without reading; and **release impact is a real question**, answered by
`sdlc commit-check`, because the commit types decide the version. No
attribution section.

## Deploys

**An agent never triggers a deploy** — no deploy CLI, no manually firing a
workflow — even where the credentials are present and configured.

A pipeline that deploys on its own designed trigger, such as a real merge to the
default branch, is expected to keep working exactly as built. The owner's merge
causing a deploy is normal CI/CD; the agent causing one is not.

## Deviating

The pipeline shape, the coverage gate, dependabot and the PR template are
defaults. Any of them can be dropped — in the deviation list, with a reason.
Semgrep and Checkov are conditional recommendations rather than defaults, so
*not* having them where they don't apply is not a deviation and needs no entry.
