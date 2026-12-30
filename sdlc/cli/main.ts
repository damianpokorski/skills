import { board } from "./commands/board.ts"
import { cardLint } from "./commands/card-lint.ts"
import { cleanVerify } from "./commands/clean-verify.ts"
import { commitCheck, commitPlan } from "./commands/commit.ts"
import { decisionsLint } from "./commands/decisions-lint.ts"
import { doctor } from "./commands/doctor.ts"
import { gate } from "./commands/gate.ts"
import { profileLint, profileMigrate } from "./commands/profile-lint.ts"
import { parseArgs } from "./lib/args.ts"

const USAGE = `sdlc: the mechanical half of the SDLC skills, as a command.

  sdlc profile lint [--profile <path>] [--json]
      Checks .claude/sdlc.md against the profile template (the plugin's, or the
      repo's override): headings, labels, placeholders, vocabularies, the
      decision-log path, the commands, the deny list.
  sdlc profile migrate [--dry-run]
      Renames aliased labels and adds missing fields with <fill in> placeholders.

  sdlc card lint <file|-> [--ready] [--title <t>] | sdlc card lint --item <PVTI_> [--ready]
      Checks a card body against the card template (the plugin's, or the
      repo's override). --ready applies the definition of ready. --item reads
      title and body from the board, so the [Trivial] prefix is seen.

  sdlc decisions lint [--log <path>] [--cite <file>]... [--verify] [--strict] [--json]
      Checks the decision log's entries against the decision template and that
      every ID cited in CLAUDE.md (and any --cite file) resolves.

  sdlc doctor [--format text|json|findings]
      The mechanical half of repo-review: profile and decisions lints, second
      linters, Biome settings, hooks installed, release preset, .scratch,
      checklists, workflows pinned and hardened, Dependabot, PR template,
      coverage threshold, the SDLC block, README audience, local skills.

  sdlc gate [--fast] [--force] [--max-age <minutes>] [--show]
      Runs the profile's gate once per tree state; an unchanged tree returns
      the recorded result.
  sdlc clean-verify [--ref HEAD] [--install <cmd>] [--keep]
      Installs and runs the gate in a detached worktree at HEAD.

  sdlc commit-check --message '<msg>' | <file> | -
      Parses a Conventional Commit, says which release it cuts under each
      preset, runs commitlint where the repo has it.
  sdlc commit-plan <plan.json|-> [--reset]
      Emits the pasteable zsh command chain for a list of commits, correctly
      quoted, after checking every message.

  sdlc board <verb> ...           see: sdlc board help

Per-repo configuration: .claude/sdlc.json may disable a rule with a decision
ID, alias a label, point at a template override directory, or mark the
decision log as legacy. Exit codes: 0 clean, 1 findings at error level, 2
could not run.`

export async function main(argv: string[]): Promise<number> {
  const [cmd, sub, ...rest] = argv
  const tail = (n: number) => parseArgs(argv.slice(n))
  try {
    switch (cmd) {
      case "profile":
        if (sub === "lint") return profileLint(tail(2)).print()
        if (sub === "migrate") return profileMigrate(tail(2))
        break
      case "card":
        if (sub === "lint") return (await cardLint(tail(2))).print()
        break
      case "decisions":
        if (sub === "lint") return decisionsLint(tail(2)).print()
        break
      case "doctor":
        return doctor(tail(1))
      case "gate":
        return await gate(tail(1))
      case "clean-verify":
        return await cleanVerify(tail(1))
      case "commit-check":
        return commitCheck(tail(1)).print()
      case "commit-plan":
        return commitPlan(tail(1))
      case "board":
        return await board(tail(1))
      case "version":
        console.log(JSON.parse(await Bun.file(new URL("../.claude-plugin/plugin.json", import.meta.url)).text()).version)
        return 0
      case "help":
      case "--help":
      case "-h":
      case undefined:
        console.log(USAGE)
        return cmd === undefined ? 2 : 0
    }
    console.error(`unknown command: ${[cmd, sub].filter(Boolean).join(" ")}\n`)
    console.log(USAGE)
    return 2
  } catch (e) {
    console.error(`sdlc: ${e instanceof Error ? e.message : String(e)}`)
    return 2
  }
}
