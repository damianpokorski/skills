# CLAUDE.md

This repository *is* the SDLC practice — a Claude Code plugin marketplace of
shared skills. It has no application code, no build, and no test suite. What it
has instead is a correctness bar on prose, because every file here is
instructions another session will follow.

See [`README.md`](README.md) for the plugin layout and how to install them.

## Layout

```
.claude-plugin/marketplace.json    lists every plugin
<plugin>/.claude-plugin/plugin.json
<plugin>/references/                shared by two or more of the plugin's skills
<plugin>/skills/<name>/SKILL.md
<plugin>/skills/<name>/references/  used by that one skill, loaded on demand
docs/MIGRATION.md                  the per-repo plan for adopting these
```

**Reference data that two skills need goes at the plugin root, not inside
either skill.** `sdlc-core/references/stack.md` is the case: both
`project-setup` and `repo-review` read the stack, and putting it inside one of
them would have made the other borrow it. Skills link to it as
`../../references/<file>`, which resolves from any skill directory in the same
plugin. Reference data belongs in a file rather than a SKILL.md body whenever
it is a table or a list someone consults, rather than a procedure someone
follows.

A plugin directory name, its `plugin.json` `name`, and its entry in
`marketplace.json` must all agree. A skill's directory name and its frontmatter
`name` must also agree.

## Writing a skill

**The description is the trigger.** It decides whether the skill loads at all,
so it names the situations in the vocabulary work is actually asked for, not a
summary of the body. Write what it does, when to use it, and — where it would
otherwise be reached for wrongly — what it is not.

**Keep the hard-won specifics.** These skills are valuable because they carry
what was learned the expensive way: the id that looks right and isn't, the flag
that must stay on, the type that returns no release. A rewrite that smooths
those into general advice has destroyed the thing worth keeping. When
compressing, cut the general and keep the specific.

**State what was verified.** Where a claim was actually exercised against a real
system, say so. Where it comes from a tool definition and has not been
confirmed, say that instead. A reader needs to know which is which.

**Project specifics go in the profile, not the skill.** A command, a column
name, a path, a project number — if it differs per repo, it belongs in that
repo's `.claude/sdlc.md`. A skill that hardcodes one is a skill that works in
exactly one repo.

**End with "What this is not."** Every skill here has one, and it is load-bearing
— it is how the skills stay separable rather than each growing into the others.

**No emoji.** Not in a skill, not in a commit message.

## Cross-references

Skills reference each other by bare name — `feature-work`, `decision-log` — not
by path, because a path changes when a skill moves between plugins.

**References cross plugin boundaries, and that's intended.**
`definition-of-done` lives in `sdlc-core` and names `feature-definition` and
`feature-work` from `sdlc-delivery`, because it is one contract read from both
ends. What that costs is that a reference can point at a skill the project
hasn't installed — so **a cross-plugin reference must degrade gracefully**: the
sentence around it still has to make sense to a reader who can't follow it.
Write "the closing pass in `definition-of-done`" and then say what the pass
does; don't write "see `definition-of-done`" and stop.

When a reference is added, check the target still exists and still covers what
the reference claims.

## Changing a skill

Change it **here**, never in a project's local copy — divergent copies of the
same skill are the problem this repository exists to solve.

Before saying a change is done:

- Every `.json` parses.
- Every `SKILL.md` has frontmatter with `name` and `description`, and `name`
  matches its directory.
- Every bare-name cross-reference resolves to a skill that exists.
- Every plugin in `marketplace.json` has a directory and a `plugin.json`.

```sh
for f in .claude-plugin/marketplace.json */.claude-plugin/plugin.json; do
  python3 -c "import json;json.load(open('$f'))" || echo "INVALID: $f"
done
```

Bump the plugin's `version` when its skills change meaningfully.

## Version control

Standard practice for these repos: **read git history, never write to it** —
unless commit authority was established for the current work item, per
`feature-work`'s Step 0. Pushing, PRs, tags and releases are never permitted.

No attribution in commit messages: no `Co-Authored-By`, no "Generated with",
nothing equivalent.

Commits follow Conventional Commits. There is no commitlint hook here yet, so
the format is a convention rather than an enforced one — `feat(sdlc-core):`,
`docs(readme):`, with the plugin as the scope.

## Backlog

Not yet on a board. When one is set up, it follows the same rules as every other
project: a private GitHub Projects board of draft cards, no `TODO.md`, no
markdown checklist anywhere in this repo.
