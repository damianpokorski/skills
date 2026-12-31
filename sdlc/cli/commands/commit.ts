import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { type Args, bool, str } from "../lib/args.ts"
import { findProfile, loadProfile } from "../lib/profile.ts"
import { Report } from "../lib/report.ts"

export const TYPES = ["build", "chore", "ci", "docs", "feat", "fix", "perf", "refactor", "revert", "style", "test"]
export type Release = "major" | "minor" | "patch" | "none"

export interface Classified {
  type?: string
  scope?: string
  bang: boolean
  subject?: string
  footerBreaking: "BREAKING CHANGE" | "BREAKING-CHANGE" | null
  release: Release
  releaseUnderAngular: Release
}

// What semantic-release will do with this message, and the trap: under the
// default (angular) preset `feat!:` parses with no type and cuts no release,
// and the hyphenated BREAKING-CHANGE footer yields minor, not major.
export function classify(message: string): Classified {
  const [header = "", ...rest] = message.replace(/\r\n/g, "\n").split("\n")
  const m = /^(\w+)(?:\(([^)]*)\))?(!)?: (.+)$/.exec(header)
  const body = rest.join("\n")
  const footerBreaking = /^BREAKING CHANGE:/m.test(body) ? "BREAKING CHANGE" : /^BREAKING-CHANGE:/m.test(body) ? "BREAKING-CHANGE" : null
  const type = m?.[1]
  const bang = m?.[3] === "!"
  const base = (t?: string): Release => (t === "feat" ? "minor" : t === "fix" || t === "perf" ? "patch" : "none")
  const release: Release = bang || footerBreaking ? "major" : base(type)
  // angular: `!` is not \w, so the header does not parse at all; only the
  // space-separated footer is a breaking note.
  const angularType = bang ? undefined : type
  const releaseUnderAngular: Release = footerBreaking === "BREAKING CHANGE" ? "major" : base(angularType)
  return { type, scope: m?.[2], bang, subject: m?.[4], footerBreaking, release, releaseUnderAngular }
}

export function presetOf(root: string): "conventionalcommits" | "angular" | "unknown" {
  for (const f of [".releaserc.json", ".releaserc", "release.config.js", "release.config.mjs", ".releaserc.js"]) {
    if (existsSync(join(root, f))) {
      const t = readFileSync(join(root, f), "utf8")
      return /conventionalcommits/.test(t) ? "conventionalcommits" : "angular"
    }
  }
  return "unknown"
}

export function checkMessage(message: string, report: Report, root?: string, runCommitlint = true): Classified {
  const c = classify(message)
  const [header = ""] = message.split("\n")
  const file = "<message>"
  if (!c.type) report.error("M001", `header does not parse as <type>(<scope>)?: <subject>: "${header.slice(0, 80)}"`, file, 1)
  else if (!TYPES.includes(c.type)) report.error("M001", `type "${c.type}" is not in config-conventional's list (${TYPES.join(" ")}); the commit-msg hook rejects it`, file, 1)
  if (c.subject) {
    if (/^[A-Z][a-z]/.test(c.subject)) report.warn("M002", `subject starts with a capital letter; config-conventional rejects sentence case (commitlint has the final say)`, file, 1)
    if (/\.$/.test(c.subject)) report.error("M002", `subject ends with a full stop`, file, 1)
    if (/!/.test(c.subject)) report.warn("M003", `subject contains "!", which interactive zsh history-expands even inside double quotes; reword it`, file, 1)
  }
  if (header.length > 100) report.error("M004", `header is ${header.length} characters; the limit is 100`, file, 1)
  message.split("\n").slice(1).forEach((l, i) => {
    if (l.length > 100) report.error("M004", `body line ${i + 2} is ${l.length} characters; body-max-line-length is 100 and -m passes it unwrapped`, file, i + 2)
  })
  const preset = root ? presetOf(root) : "unknown"
  if (c.bang && preset === "angular") report.error("M005", `"!" marks a breaking change, but this repo's release config is on the angular default, under which \`${c.type}!:\` cuts no release at all. Use the BREAKING CHANGE: footer, or pin "preset": "conventionalcommits"`, file, 1)
  else if (c.bang && preset === "unknown") report.warn("M005", `"!" marks a breaking change; where semantic-release is wired up, make sure .releaserc pins "preset": "conventionalcommits", or \`${c.type}!:\` cuts no release`, file, 1)
  if (c.footerBreaking === "BREAKING-CHANGE") report.error("M005", `BREAKING-CHANGE: (hyphenated) yields minor, not major, under the angular preset; write BREAKING CHANGE:`, file)
  if (/Co-Authored-By|Generated with/i.test(message)) report.error("M006", `attribution in the message; the practice carries none`, file)
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(message)) report.error("M006", `emoji in the message`, file)
  if (runCommitlint && root && hasCommitlint(root)) {
    const r = spawnSync("bunx", ["commitlint"], { cwd: root, input: message, encoding: "utf8" })
    if (r.status !== 0) report.error("M007", `commitlint rejects it:\n${(r.stdout + r.stderr).trim()}`, file)
    else report.info("M007", `commitlint accepts it`, file)
  }
  return c
}

function hasCommitlint(root: string) {
  return ["commitlint.config.js", "commitlint.config.ts", "commitlint.config.mjs", "commitlint.config.cjs", ".commitlintrc", ".commitlintrc.json"].some((f) => existsSync(join(root, f)))
}

export function commitCheck(args: Args): Report {
  const report = new Report("commit-check", bool(args, "json"))
  let message = str(args, "message")
  const file = str(args, "file") ?? args.positional[0]
  if (!message && file) message = readFileSync(file === "-" ? 0 : file, "utf8")
  if (!message) throw new Error("usage: sdlc commit-check --message '<msg>' | <file> | -")
  const profile = str(args, "profile") ?? findProfile()
  const root = profile ? loadProfile(profile).root : process.cwd()
  const c = checkMessage(message.replace(/\n+$/, ""), report, root, !bool(args, "no-commitlint"))
  report.info("M000", `type ${c.type ?? "?"}${c.scope ? `(${c.scope})` : ""}: cuts a ${c.release} release with the conventionalcommits preset${c.release !== c.releaseUnderAngular ? `, ${c.releaseUnderAngular} under the angular default` : ""}`)
  return report
}

// ------------------------------------------------------------- commit-plan
export interface PlannedCommit {
  paths: string[]
  subject: string
  body?: string[]
}

// zsh quoting rules, applied by a program instead of remembered:
// the subject in single quotes (an apostrophe becomes '\''), the body in
// $'...' with \n between lines and hard wrapping at 90, nothing double-quoted.
export function shellSingle(s: string): string {
  return `'${s.replace(/'/g, `'\\''`)}'`
}
export function shellDollar(lines: string[]): string {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")
  return `$'${lines.map(esc).join("\\n")}'`
}
export function wrap(line: string, width = 90): string[] {
  if (line.length <= width) return [line]
  const words = line.split(/\s+/)
  const out: string[] = []
  let cur = ""
  for (const w of words) {
    if ((cur + " " + w).trim().length > width && cur) {
      out.push(cur)
      cur = w
    } else cur = (cur ? cur + " " : "") + w
  }
  if (cur) out.push(cur)
  return out
}

export function renderPlan(plan: PlannedCommit[], opts: { reset?: boolean; log?: number } = {}): string {
  const parts: string[] = []
  if (opts.reset) parts.push("git reset")
  for (const c of plan) {
    const add = c.paths.length ? `git add -- ${c.paths.map(shellSingle).join(" ")} && ` : ""
    const body = c.body?.flatMap((l) => (l === "" ? [""] : wrap(l))) ?? []
    const bodyArg = body.length ? ` -m ${shellDollar(body)}` : ""
    parts.push(`${add}git commit -m ${shellSingle(c.subject)}${bodyArg}`)
  }
  parts.push(`git log --oneline -${opts.log ?? Math.max(3, plan.length)}`)
  return parts.join(" && ")
}

export function commitPlan(args: Args): number {
  const file = args.positional[0]
  if (!file) throw new Error("usage: sdlc commit-plan <plan.json|-> [--reset] [--no-commitlint]\n  plan.json: [{\"paths\":[...],\"subject\":\"feat(x): ...\",\"body\":[\"line\",...]}]")
  const plan: PlannedCommit[] = JSON.parse(readFileSync(file === "-" ? 0 : file, "utf8"))
  const profile = str(args, "profile") ?? findProfile()
  const root = profile ? loadProfile(profile).root : process.cwd()
  const report = new Report("commit-plan", false)
  let release: Release = "none"
  const rank: Release[] = ["none", "patch", "minor", "major"]
  plan.forEach((c, i) => {
    const sub = new Report(`commit ${i + 1}`)
    // check the message as it will be committed: body lines hard-wrapped
    const wrapped = c.body?.flatMap((l) => (l === "" ? [""] : wrap(l))) ?? []
    const msg = [c.subject, ...(wrapped.length ? ["", ...wrapped] : [])].join("\n")
    const cls = checkMessage(msg, sub, root, !bool(args, "no-commitlint"))
    for (const f of sub.findings) report.add(f.level, f.code, `commit ${i + 1}: ${f.message}`, f.file, f.line)
    if (rank.indexOf(cls.release) > rank.indexOf(release)) release = cls.release
    for (const p of c.paths) if (/^(\.|\.\/|-A|-u|--all|--update|:\/|\*)$/.test(p) || p.startsWith("-")) report.error("M008", `commit ${i + 1} stages "${p}"; name explicit paths`, "<plan>")
    if (!c.paths.length && plan.length > 1) report.warn("M008", `commit ${i + 1} names no paths; in a split every commit names its paths`, "<plan>")
  })
  if (bool(args, "reset")) {
    const staged = spawnSync("git", ["diff", "--cached", "--stat"], { cwd: root, encoding: "utf8" }).stdout.trim()
    if (staged) report.warn("M009", `the index holds a staged selection; \`git reset\` destroys it as a distinct state and a partial \`git add -p\` has no reflog. Record it first: git diff --cached > /tmp/index.patch`, "<index>")
  }
  console.log(report.format())
  if (report.hasErrors) {
    console.log("\nno command emitted: fix the errors above and run again")
    return 1
  }
  console.log("")
  console.log("```bash")
  console.log(renderPlan(plan, { reset: bool(args, "reset") }))
  console.log("```")
  console.log(`\nrelease impact: ${release}${release === "none" ? " (no version will be cut by these commits)" : ""}`)
  return 0
}
