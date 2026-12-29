# Verification

Reference data. Read by `card-contract` before closing a card,
`repo-review` before reporting findings, `feature-work` and `batch-work` when
checking an acceptance criterion, and `prep-commit` when reviewing a diff.

**Pick the method from what the claim is made of.** A verification that is
cheaper than the claim it is checking does not verify it — it produces a
confident wrong answer, which is worse than no answer because it stops anyone
looking again.

## Grep verifies tokens. Reading verifies language.

The deciding question, and it takes a second to ask:

> **Can I write the complete list of strings that would constitute a violation,
> before I look?**

| Answer | Method | Because |
| --- | --- | --- |
| **Yes** | `grep` | The thing is enumerable: an identifier, an import path, a config key, a version pin, a route, an env var, a class name, a decision ID |
| **No** | **Read the whole relevant file set** | The thing is language: prose, sample copy, tone, naming, alt text, "does this still describe reality" |

For the second row, **the term list is the problem**. You are searching for what
you failed to think of, and a list of search terms is a list of what you did
think of. It cannot contain the miss by construction. Every term you add makes
the result feel more thorough without making it more complete.

So for a language-shaped claim, enumerate **files**, not terms. Read every file
of the relevant type. It costs more context and it is the only thing that
actually answers the question.

## Reading the file is not the same as reading its content

A full read is only full if it covers the whole content surface, and the obvious
extraction usually does not.

Stripping tags from HTML to read "the visible text" drops every attribute — and
`alt`, `aria-label`, `title`, `value` and `placeholder` are all content a reader
or a screen reader receives. A pass over rendered text alone will report a file
clean while an `aria-label` in it still describes something that is no longer
there.

The same trap in other shapes: a JSON file's prose lives in values, not keys, so
a schema-shaped skim misses it. A code file's prose lives in comments and string
literals. A Markdown file's examples live in fenced blocks that a prose reader
skims past.

**Before reading a set, ask where the words actually live in that format**, and
make the extraction cover all of it. The same design system that passed three
term greps also passed a visible-text read, and the next pass — over attributes
only — found an `aria-label` carrying a full CV line, a `lastChange.note` buried
in a JSON config, and ten `aria-label="Pick order …"` strings.

## The file set must match the criterion

This half **is** mechanical, and it is the cheaper of the two errors to catch:

> **The file set you searched must be the file set your claim names.**

A criterion saying "no preview, component README or token value contains X",
verified by a grep over `*/preview.html`, will pass while the criterion fails.
The grep was correct. The conclusion was not, because the glob was narrower
than the sentence.

Before reporting a verification, read your own command back against the
criterion's wording and check the two name the same set. If the criterion says
three things, the command covers three things.

## Worked example — three passes, three misses

A design system had to have its sample content made neutral before publication:
no personal name, employer, job title, CV claim, stack list or project name,
across 58 component previews, their READMEs, token metadata and guidance prose.

- **Pass one** grepped for the obvious identity terms. It found seven files, and
  the card was closed on it. The grep ran over previews only, while the
  criterion named previews, READMEs and token metadata.
- **Pass two** was prompted by *looking* at the rendered gallery, which showed a
  portfolio headline and a list of real project names. Neither contained a
  personal name, so no identity term could have matched them.
- **Pass three** came from reading component READMEs while writing framework
  wrappers against them — and found 14 more files, including token `usage`
  strings appending a CV example to each documented colour meaning.

Each grep was correctly written. Each conclusion was wrong. Reading the 58
previews once would have cost more context than all three passes together and
would have been right the first time.

## When the full read is genuinely too large

Narrow by **file set**, and say what you did not read.

- Narrowing by file set is a declared gap: "I read the 58 previews and their
  READMEs; I did not read the guidance prose." The reader knows what they are
  getting.
- Narrowing by search term is an undeclared gap dressed as a complete answer.

Rank the files by likelihood and read in batches, reporting after each, rather
than sampling across all of them. A complete answer about half the files beats a
partial answer about all of them, because the first one's boundary is visible.

## Your machine is not a clean checkout

A check can pass locally because of state your machine accumulated and a fresh
checkout does not have. The check is real, the result is real, and it still
tells you nothing about whether CI will go green.

The state is usually something created by hand during development and never
written into a script: a directory, a generated file, an installed tool, an
environment variable, a cached artifact. It works every time locally, because
it exists every time locally.

A worked example. A parity check compiled components into a directory the build
script wrote to but never created — it had been made by hand, once, months of
session-time earlier. Every local run passed. The first CI run failed on
`ENOENT`, because a clean checkout has no such directory. The fix was one
`mkdirSync(..., { recursive: true })`; the cost was a red pipeline that someone
else had to read.

**So verify from a clean tree before claiming a pipeline works.** A clean tree
means *tracked content at a committed state* — untracked files that no script
reproduces are the defect being hunted, so a recipe that copies them has
verified nothing. Use a worktree rather than a `tar` copy:

```bash
tmp=$(mktemp -d) && git worktree add --detach "$tmp" HEAD \
  && cd "$tmp" && <install from lockfile> && <each gate task, in CI's order>
# clean up: git worktree remove "$tmp"
```

Three reasons this shape and not a copy. It carries no untracked state, which is
the whole point. It keeps `.git`, so `--changed`, lint-staged, any
regenerate-and-diff drift check and `release:dry` behave as they do in CI. And it
cannot extract over the source: a `cd` to an unset variable **succeeds in zsh**
and leaves you in the working tree, which turns a verification into an
overwrite.

That same run found a second failure in the same change — an unsorted import
that the local gate had not seen because the file was formatted after the last
local gate run and before the commit. One clean run caught both.

**The general form: a check inherits every assumption its environment makes.**
Ask what the environment is providing that the claim does not mention, and
remove it before trusting the result.

## Looking is a verification method

For anything that renders, **rendering it and looking is the only check that
catches the class of defect automated checks are blind to** — content that is
present but cut off, an attribute set but overridden, a theme that is wrong only
in one state.

Two real cases, both of which passed their programmatic check:

- A gallery's frames reported `clipped: 0` by one measure while visibly cutting
  off buttons and a whole caption line.
- A button had `hidden === true` asserted and still rendered, because
  `[hidden]` is a user-agent rule and any class setting `display` beats it.

The assertion was true and the outcome was wrong in both. See `visual-review`.

## What this is not

It does not say grep is a poor tool. Grep is the right tool for the first row of
the table and nothing beats it there — an exact identifier, a pinned SHA, a
decision ID, an import path. The failure is only ever using it for the second
row, where the question is about language and the answer cannot be enumerated in
advance.
