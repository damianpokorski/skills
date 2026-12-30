# Authority: who holds what

Reference data; consulted, not followed. README.md says which skills read it.
**The single most load-bearing statement in the suite**, which is why it has
its own file.

Three artefacts hold three different things, and the division has to be strict
or it becomes two sources of truth. Everything else here follows from that.

## The SDLC block in CLAUDE.md

**Every repo on these practices carries this near the top of its CLAUDE.md.**
The reason is mechanical. CLAUDE.md is always in context; a file it only names
is read when a skill happens to trigger. The `@.claude/sdlc.md` import line
loads the profile into every session, so no session guesses a command. The
block is in `templates/sdlc-block.md`.

The exact text is `templates/sdlc-block.md`: the `@.claude/sdlc.md` import,
two sentences, and the deviation list.

Four rules about it:

- **Keep it short.** It is a pointer, not a summary. A summary of the shared
  practices in CLAUDE.md is the duplication this block exists to prevent.
- **CLAUDE.md genuinely wins on conflict**, and the shared skills say so too.
  Where this repo differs, CLAUDE.md is right and the skill is wrong for this
  repo. Flag the conflict rather than resolving it silently.
- **Import the profile, don't describe it.** The `@.claude/sdlc.md` line is
  the whole mechanism; a sentence about the profile is a pointer a session can
  skip.
- **The deviation list is exhaustive by construction.** Its value comes
  entirely from "anything not listed follows the default" being true. A list
  that is merely indicative is worse than none, because it licenses the reader
  to assume unlisted differences are also fine.

## Deviations: who holds what

A deviation gets recorded in more than one place, which is exactly how two
sources of truth start. The division is strict:

| Where | Holds | Does not hold |
| --- | --- | --- |
| **CLAUDE.md's deviation list** | The exhaustive list, one line each, with decision IDs. **Authoritative** — it wins on conflict | The reasoning |
| **The decision log** | *Why* — the forcing constraint, what lost, when it was agreed | The list |
| **`.claude/sdlc.md`** | The operational facts a skill acts on (`Commit authority: read-only`, a target tier, a token path) | A second copy of the list |

The profile deliberately has **no deviations section**. Its fields already carry
the operational half, and a parallel list is the duplication this table exists
to prevent. A field that disagrees with the deviation list is a finding —
`repo-review` checks exactly that.

### Record it in the same change

Agree the deviation, add it to CLAUDE.md's list, write its decision-log entry,
and update the profile — **all in one change**. Don't file it as a follow-up
card. "Update the docs to match what we did" is the card that never gets done,
and the two sources of truth diverge in exactly that window.

### When a deviation should change the shared practice instead

A deviation is a local exception. **When several repos carry the same
deviation, it is no longer an exception — it is the actual practice, and the
shared reference is wrong.**

So before recording one, check whether it is already recorded elsewhere. If it
is, fix it upward: change the shared reference, and delete the local note from
every repo carrying it. Otherwise the recommendation documents something nobody
does, and every new repo starts from a default it immediately overrides.

The same applies to a deviation that turns out to be straightforwardly better.
Propose it as a change to the reference rather than letting it propagate by
copying — `repo-review` surfaces the recurrence, but only if the deviations are
written down to be compared.

**But distinguish a shared choice from a shared absence.** The rule above holds
when those repos *chose* the same thing. It does not hold when they simply never
set it. Inertia is not a practice. A recommendation whose whole point is "set
this explicitly so a tool's default can't shift under you" is not refuted by
repos having left it implicit. So ask which it is first: did someone decide, or
did nobody?

Biome formatter options left unset are the standing example: a repo that never
set them has not chosen anything, so the recommendation to set them stands and
the finding is against the repo.

**Also check the claim itself before relying on it.** Any sentence here
asserting that repos share a convention is worth grepping first. A named
CLAUDE.md section for deliberate gaps is the usual example of a convention
assumed rather than checked.

### What CLAUDE.md keeps, and what moves out

Once the shared plugins are installed, much of a mature CLAUDE.md is restating
them. The split:

| Stays in CLAUDE.md | Moves to a shared reference |
| --- | --- |
| This repo's architecture and module layout | The layering pattern itself |
| Its deliberate gaps, with revisit conditions | What a deliberate gap is |
| Its specific rules — a named escaping function, a hardware-naming rule | Generic conventions (`style.md`) |
| Which commands exist and what they do | That a gate must pass before done |
| Policy this repo sets — git authority, attribution | How commits get prepared |
| Its data model and its constraints | The stack and the structure |

The test: **would this sentence be true of a different repo on these
practices?** If yes, it belongs in a shared reference and CLAUDE.md should point
rather than repeat. If no, it stays — and is the reason CLAUDE.md exists.
