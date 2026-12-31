import { createHash } from "node:crypto"
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { isAbsolute, join } from "node:path"
import { type Args, bool, str } from "../lib/args.ts"
import { findProfile, gateCommand, loadProfile } from "../lib/profile.ts"

interface Record_ {
  hash: string
  command: string
  exit: number
  at: string
}
type Store = Record<string, Record_> // keyed by variant

// Runs the profile's gate once per tree state. The tree hash covers HEAD, every
// tracked change (staged or not) and the content of every untracked file git
// does not ignore. A second call on the same hash within --max-age returns the
// recorded result: a gate run is independent of belief the first time, and the
// same command on the same bytes a second time adds nothing but minutes.
export async function gate(args: Args): Promise<number> {
  const profilePath = str(args, "profile") ?? findProfile()
  if (!profilePath) {
    console.error("sdlc gate: no .claude/sdlc.md found (or pass --profile)")
    return 2
  }
  const p = loadProfile(profilePath)
  const variant = bool(args, "fast") ? "fast" : "full"
  const cmd = gateCommand(p, variant)
  if (!cmd) {
    console.error(`sdlc gate: the profile names no Check (${variant}) command`)
    return 2
  }
  const root = p.root
  const gitDir = git(root, ["rev-parse", "--git-dir"]).trim()
  if (!gitDir) {
    console.error("sdlc gate: not a git repository")
    return 2
  }
  // In a linked worktree --git-dir is absolute; in the main tree it is ".git".
  const storePath = join(isAbsolute(gitDir) ? gitDir : join(root, gitDir), "sdlc-gate.json")
  const store: Store = existsSync(storePath) ? JSON.parse(readFileSync(storePath, "utf8")) : {}
  const hash = treeHash(root)
  const maxAgeMin = Number(str(args, "max-age") ?? 60)
  // The record is keyed by the command, so `Check (fast): same` shares the
  // full variant's result instead of running the identical command twice.
  const key = createHash("sha256").update(cmd).digest("hex").slice(0, 16)

  if (bool(args, "show")) {
    console.log(JSON.stringify({ variant, command: cmd, treeHash: hash, recorded: store[key] ?? null }, null, 2))
    return 0
  }

  const prev = store[key]
  if (prev && !bool(args, "force") && prev.hash === hash && prev.command === cmd) {
    const ageMin = (Date.now() - Date.parse(prev.at)) / 60000
    if (ageMin <= maxAgeMin) {
      console.log(`sdlc gate: tree ${hash.slice(0, 12)} unchanged since ${prev.at}; recorded result: ${prev.exit === 0 ? "PASS" : `FAIL (exit ${prev.exit})`}. Use --force to re-run.`)
      return prev.exit
    }
  }

  console.log(`sdlc gate (${variant}): ${cmd}`)
  const r = spawnSync("bash", ["-c", cmd], { cwd: root, stdio: "inherit" })
  const exit = r.status ?? 1
  // A gate that writes an unignored file changes the tree it just checked; the
  // result applies to the tree as it is now, so record that hash, and say so.
  const after = treeHash(root)
  if (after !== hash) {
    const newFiles = git(root, ["ls-files", "--others", "--exclude-standard"]).trim().split("\n").filter(Boolean).slice(0, 5)
    console.log(`sdlc gate: the gate changed the tree (untracked output, e.g. ${newFiles.join(", ") || "modified files"}); add it to .gitignore or the cache cannot help`)
  }
  store[key] = { hash: after, command: cmd, exit, at: new Date().toISOString() }
  writeFileSync(storePath, JSON.stringify(store, null, 2))
  console.log(`sdlc gate: ${exit === 0 ? "PASS" : `FAIL (exit ${exit})`} on tree ${after.slice(0, 12)}`)
  return exit
}

function git(cwd: string, a: string[]): string {
  const r = spawnSync("git", a, { cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 })
  return r.status === 0 ? r.stdout : ""
}

export function treeHash(root: string): string {
  const h = createHash("sha256")
  h.update(git(root, ["rev-parse", "HEAD"]))
  h.update(git(root, ["diff", "HEAD", "--binary"]))
  const untracked = git(root, ["ls-files", "--others", "--exclude-standard", "-z"]).split("\0").filter(Boolean)
  for (const f of untracked.sort()) {
    h.update(`\0${f}\0`)
    try {
      h.update(readFileSync(join(root, f)))
    } catch {
      h.update("<unreadable>")
    }
  }
  return h.digest("hex")
}
