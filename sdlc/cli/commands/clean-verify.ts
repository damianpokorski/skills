import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type Args, bool, str } from "../lib/args.ts"
import { commandIn, findProfile, gateCommand, loadProfile } from "../lib/profile.ts"

// Runs the gate in a detached worktree at HEAD: tracked content at a committed
// state, no untracked files, no accumulated local state. A pass here predicts
// CI; a pass in the working tree does not.
export async function cleanVerify(args: Args): Promise<number> {
  const profilePath = str(args, "profile") ?? findProfile()
  if (!profilePath) {
    console.error("sdlc clean-verify: no .claude/sdlc.md found")
    return 2
  }
  const p = loadProfile(profilePath)
  const root = p.root
  const gate = str(args, "command") ?? gateCommand(p, "full")
  if (!gate) {
    console.error("sdlc clean-verify: the profile names no Check (full) command")
    return 2
  }
  const install = str(args, "install") ?? commandIn(p.get("Commands", "Install")) ?? guessInstall(root)
  const ref = str(args, "ref") ?? "HEAD"
  const dirty = spawnSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" }).stdout.trim()
  if (dirty) console.log(`note: the working tree has uncommitted changes; this verifies ${ref}, not them`)
  const tmp = mkdtempSync(join(tmpdir(), "sdlc-clean-"))
  const add = spawnSync("git", ["worktree", "add", "--detach", tmp, ref], { cwd: root, stdio: "inherit" })
  if (add.status !== 0) {
    rmSync(tmp, { recursive: true, force: true })
    return 2
  }
  try {
    const steps = [install, gate].filter((s): s is string => !!s)
    for (const s of steps) {
      console.log(`\nclean-verify: ${s}`)
      const r = spawnSync("bash", ["-c", s], { cwd: tmp, stdio: "inherit" })
      if (r.status !== 0) {
        console.log(`\nclean-verify: FAIL at "${s}" (exit ${r.status}) in a clean worktree of ${ref}`)
        return r.status ?? 1
      }
    }
    console.log(`\nclean-verify: PASS; ${ref} installs and passes the gate from a clean tree`)
    return 0
  } finally {
    if (bool(args, "keep")) console.log(`worktree kept at ${tmp}; remove with: git worktree remove --force ${tmp}`)
    else {
      spawnSync("git", ["worktree", "remove", "--force", tmp], { cwd: root })
      if (existsSync(tmp)) rmSync(tmp, { recursive: true, force: true })
    }
  }
}

function guessInstall(root: string): string | undefined {
  if (existsSync(join(root, "bun.lock")) || existsSync(join(root, "bun.lockb"))) return "bun install --frozen-lockfile"
  if (existsSync(join(root, "pnpm-lock.yaml"))) return "pnpm install --frozen-lockfile"
  if (existsSync(join(root, "package-lock.json"))) return "npm ci"
  if (existsSync(join(root, "yarn.lock"))) return "yarn install --frozen-lockfile"
  return undefined
}
