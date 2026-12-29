# CLAUDE.md

This repository *is* the SDLC practice: a Claude Code plugin marketplace of
shared skills. It has no application code, no build, and no test suite. Instead
it has a correctness bar on prose, because every file here is instructions
another session will follow.

See [`README.md`](README.md) for the plugin layout and how to install them.

## Layout

```
.claude-plugin/marketplace.json    lists every plugin
<plugin>/.claude-plugin/plugin.json
<plugin>/references/                shared by two or more of the plugin's skills
<plugin>/skills/<name>/SKILL.md
<plugin>/skills/<name>/references/  used by that one skill, loaded on demand
```

**Reference data that two skills need goes at the plugin root, not inside
either skill.** `sdlc-core/references/stack.md` is the example: both
`project-setup` and `repo-review` read the stack, and putting it inside one of
them would leave the other borrowing it. Skills link to it as
`../../references/<file>`, which resolves from any skill directory in the same
plugin. Put reference data in a file when it is a table or a list someone
consults; a procedure someone follows stays in the SKILL.md body.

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

**State what was verified.** Say so where a claim was actually exercised against
a real system. Say the opposite where it comes from a tool definition and nobody
has confirmed it. A reader needs to know which is which.

**Project specifics go in the profile, not the skill.** A command, a column
name, a path, a project number — if it differs per repo, it belongs in that
repo's `.claude/sdlc.md`. A skill that hardcodes one is a skill that works in
exactly one repo.

**End with "What this is not."** Every skill here has one, and it is load-bearing
— it is how the skills stay separable rather than each growing into the others.

**No counts, no census, no project names.** A shared file states the lesson, not
the sample it came from. "Three of four repos leave this unset", "none of these
repos has one yet", "two of four have it" — all of these are provenance wearing
a number, and all of them go stale the moment a repo changes. Write what goes
wrong and why; say "frequently absent — check rather than assume" instead of
counting. The per-repo facts belong wherever per-repo facts live, never here.

This rule has already been broken once after being corrected, so grep before
committing:

```sh
grep -rniE '\b(one|two|three|four|five|[0-9]+|several|most|many|every|all|few|more than one) (of (the )?(four|five) )?(repo|repos|project|projects)\b|none of these repos' \
  --include='*.md' sdlc-* README.md
```

**It over-matches on purpose. Read every hit; do not trust the exit code.** A
narrower pattern that counted only numbers returned clean while "several repos
leave most formatter options unset" sat in a reference file — a check cheaper
than the claim it was checking, which is exactly the failure
`references/verification.md` describes. Widening it costs a dozen lines to read
and removes the false all-clear.

What a reader has to decide per hit:

- **A census is the violation.** "Several repos leave this unset" is a factual
  claim about a fleet nobody re-surveyed. It reads as evidence and goes stale in
  silence.
- **A normative statement is fine.** "Every repo on these practices carries this"
  prescribes rather than reports, so it cannot go stale.
- **An anonymised worked example is fine**, and is often the most valuable thing
  on the page: "one repo's index still held an example config from before the
  rename" is a lesson, not a survey.

**Write to ISO 24495-1:2023.** Every file here is read by someone who then has
to act, so plain language is a correctness property, not a preference. The
specifics are Part 3 of `sdlc-core/references/style.md`. The habits that slip
here in particular:

- **The embedded aside.** A pair of em-dashes holds the main clause open while
  a second one runs. One per paragraph is a tool; one per sentence is a tic.
- **The double negative.** "Record every deviation" beats "a deviation that is
  not recorded is not a choice".
- **Reasoning before instruction.** Put what to do first; a reader who already
  agrees can then stop.

Measurable, so measure rather than guess:

```sh
# em-dashes per 100 words, worst first — a figure above ~1.5 is a rewrite signal
for f in $(git ls-files '*.md'); do
  w=$(wc -w < "$f"); d=$(grep -o '—' "$f" | wc -l)
  [ "$w" -gt 200 ] && printf '%5.1f  %s\n' "$(echo "scale=2;100*$d/$w" | bc)" "$f"
done | sort -rn | head
```

**Prefer a lint rule to an instruction.** Before writing a convention into a
skill, ask whether a static analyser could check it instead. A rule cannot be
forgotten, names the file and line, and costs no context — a written convention
is spent on every turn that loads it. This applies to the rules these skills
*recommend*, and to this repository's own (the no-emoji and no-census rules
below are both greppable, and the grep is given).

**No emoji.** Not in a skill, not in a commit message.

## Cross-references

Skills reference each other by bare name — `feature-work`, `decision-log` — not
by path, because a path changes when a skill moves between plugins.

**References cross plugin boundaries, and that's intended.**
`card-contract` lives in `sdlc-core` and names `feature-definition` and
`feature-work` from `sdlc-delivery`, because it is one contract read from both
ends. The cost is that a reference can point at a skill the project hasn't
installed, so **a cross-plugin reference must degrade gracefully**: the sentence
around it still has to make sense to a reader who can't follow it. Write "the
closing pass in `card-contract`" and then say what the pass does, rather
than "see `card-contract`" and stopping.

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

Standard practice: **read git history, never write to it** —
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
