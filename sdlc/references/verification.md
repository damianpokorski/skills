# Verification

Reference data; consulted, not followed. README.md says which skills read it.

**Pick the method from what the claim is made of.** A verification that is
cheaper than the claim it is checking does not verify it — it produces a
confident wrong answer, which is worse than no answer because it stops anyone
looking again.

## Grep verifies tokens, reading verifies language, running verifies behaviour

The deciding question, and it takes a second to ask:

> **What is this claim made of — a set of strings, a body of language, or a
> behaviour?**

| The claim is about | Method | Because |
| --- | --- | --- |
| **Something enumerable** | `grep` | You can write the list of violating strings before looking: an identifier, an import path, a config key, a version pin, a route, an env var, a class name, a decision ID |
| **Language** | **Read the whole relevant file set** | Prose, sample copy, tone, naming, alt text, "does this still describe reality" |
| **Behaviour** | **Execute it, with a check that can fail** | An error path, a boundary, a state transition, a migration, a guard clause. Neither grep nor reading can reach this one |

### Behaviour is the row that gets skipped

Reading the implementation of a behaviour tells you **what its author believed
it does**. That is the cheapest possible check on the most expensive kind of
claim, and it passes exactly when you most need it to fail.

Two rules, and they are the whole row:

- **A check that cannot fail has verified nothing.** Not "know what would turn
  it red" — *see* it red. Belief about what a test would do is the thing this
  row exists to replace.
- **A test that passes against the unmodified code has not verified the
  change.** Run it against the previous behaviour — on a fix, that is the
  reproduction; on a feature, it is the proof the criterion was not already
  true.

### Produce the evidence, not the claim

"Fails without the change" is satisfiable in words. An agent that writes the
test after the implementation, reads it, and concludes it would have failed
produces a report identical to one that ran it. So **record what you actually
observed**, in `Verified by`: the command, and the failure it printed.

```
AC2: run · bun test ./src/audio --isolate
     red before:  expect(muted).toBe(true) — received false
     green after: 4 pass
```

Any of three routes earns that line. **Write the check first** and watch it
fail. Or **run it against the previous state** — `git stash`, or the previous
commit — and quote the failure. Or, where neither is possible, say so and say
why; a declared gap is honest and an undeclared one is not.

### New surface is the case the rule cannot speak about

On a fix, reverting the source makes the check go red for the right reason. **On
a new export, route or flag, reverting makes it fail to compile** — which is
evidence the symbol was absent, not that the behaviour was wrong. "Fails without
the change" is therefore a tautology for the commonest kind of card, and an
agent can satisfy it honestly while verifying nothing.

Where the surface is new, **mutate the logic rather than removing it**: invert a
comparison, drop a guard, return the wrong branch. If the check stays green, it
is not testing the behaviour the criterion names. That is the falsifiability
test for new code, and it is a different operation from the one for a fix.

### Who checks it: isolate the verifier from the builder

This row's whole claim is that a check must be independent of what you believed.
**The agent that wrote the code is the worst available verifier of it**, and the
cheapest fix is structural rather than procedural: hand the check to a fresh
agent that cannot inherit the belief.

**Do this wherever a behavioural criterion's check was written or rewritten
while working this card** — which includes any hindsight pass that moved a seam
and rewrote the tests against it, because there the implementation and its
oracle moved together and the re-verification is circular.

The fresh agent gets exactly three things:

- the card body, for the criteria;
- the diff;
- the gate command.

It does **not** get the session, the reasoning, the order the work happened in,
or any account of what the code is supposed to do. That absence is the point.
Ask it for a per-criterion verdict and what it ran, and **put its answer in
`Verified by` rather than yours.**

Two notes. Where it disagrees with the builder, the disagreement is the finding
— do not reconcile it by explaining the code to it, because explaining is how
the belief gets transmitted. And where a project has no way to run a second
agent, say so in `Verified by`; the gap is then declared rather than hidden,
which is the whole discipline.

**Cost is the wrong axis**, and the opening phrase is a shorthand rather than
the rule. A parser, a type check or a hash is cheap and sound; reading every
file for "does this still describe reality" is expensive and still unsound.
**What matters is whether the check is independent of what you believed, and
whether it is capable of failing.**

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
make the extraction cover all of it. A file set that passes a visible-text read
can still carry the miss in an `aria-label`, a JSON `note` value or a string
literal.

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

## Worked example

A criterion says no preview, README or token value may carry identity content.
A grep for identity terms over the previews passes and the card closes. The
READMEs and token metadata the criterion also named were never searched, and
the rendered gallery, once looked at, shows project names no identity term could
have matched. Each grep was correctly written and each conclusion was wrong.
Reading the file set once costs more context than the three passes together and
is right the first time.

## When the full read is genuinely too large

Narrow by **file set**, and say what you did not read.

- Narrowing by file set is a declared gap: "I read the previews and their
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

The usual shape: a build script writes into a directory it never creates, the
directory exists locally because someone made it by hand once, every local run
passes, and the first CI run fails on `ENOENT`.

**So verify from a clean tree before claiming a pipeline works.** A clean tree
means *tracked content at a committed state*; untracked files that no script
reproduces are the defect being hunted, so a recipe that copies them has
verified nothing. `sdlc clean-verify` does it: a detached worktree at HEAD, the
install from the lockfile, the gate in CI's order, the worktree removed. It
keeps `.git`, so `--changed`, lint-staged, any regenerate-and-diff check and
`release:dry` behave as in CI, and it cannot extract over the source.

**The general form: a check inherits every assumption its environment makes.**
Ask what the environment is providing that the claim does not mention, and
remove it before trusting the result.

## Looking is a verification method

For anything that renders, **rendering it and looking is the only check that
catches the class of defect automated checks are blind to**: content present
but cut off while a measure reports `clipped: 0`, an attribute set but
overridden (`[hidden]` is a user-agent rule, and any class setting `display`
beats it), a theme wrong in one state only. The assertion is true and the
outcome is wrong. See `visual-review`.

## What this is not

It does not say grep is a poor tool. Grep is the right tool for the first row of
the table and nothing beats it there — an exact identifier, a pinned SHA, a
decision ID, an import path. The failure is only ever using it for the second
row, where the question is about language and the answer cannot be enumerated in
advance.
