import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { type Args, bool, str } from "../lib/args.ts"
import { applyConfig, loadConfig } from "../lib/config.ts"
import { commandIn } from "../lib/profile.ts"
import { placeholders } from "../lib/markdown.ts"
import { type Profile, findProfile, loadProfile, parseProfile } from "../lib/profile.ts"
import { Report } from "../lib/report.ts"
import { CORE_PROFILE_LABELS, matchesChoice, profileSchema, templateSource } from "../lib/template.ts"

// Vocabularies come from the template's `a | b | c` placeholders. A mismatch on
// a field a skill branches on is an error; on any other field it is a warning,
// because a repo's phrasing of "Coverage gate" is its own business.
const CORE_VOCAB = new Set(["Scale", "Commit authority", "Card type", "Level", "Migration regime"])

// Markdown emphasis and code spans carry no meaning for a vocabulary check.
const plain = (v: string) => v.replace(/[`*_]/g, "").trim()

const COMMAND_FIELDS = ["Check (full)", "Check (fast)", "Types", "Lint", "Unit tests", "E2E", "Visual regression", "Run it", "Release dry run", "Install"]
const RUNNERS = new Set(["mise", "bun", "bunx", "pnpm", "npm", "npx", "yarn", "node", "make", "docker", "same", "none"])

export function profileLint(args: Args): Report {
  const path = str(args, "profile") ?? findProfile()
  const report = new Report("profile lint", bool(args, "json"))
  if (!path) throw new Error("no .claude/sdlc.md found from the current directory (or pass --profile)")
  const profile = loadProfile(path)
  lintProfile(profile, report, { checkFilesystem: true })
  applyConfig(report, loadConfig(profile.root))
  return report
}

export interface ProfileLintOptions {
  checkFilesystem: boolean
}

export function lintProfileText(text: string, report = new Report("profile lint")): Report {
  return lintProfile(parseProfile(text), report, { checkFilesystem: false })
}

export function lintProfile(p: Profile, report: Report, opts: ProfileLintOptions): Report {
  const root = opts.checkFilesystem ? p.root : undefined
  const schema = profileSchema(root)
  const file = p.path
  if (root && templateSource("profile.md", root) === "repo") report.info("P000", `profile template overridden by this repo; checking against it`, file)

  // P001/P002 headings
  const have = new Set(p.sections.map((s) => s.title))
  for (const h of schema.headings) if (!have.has(h)) report.error("P001", `heading "## ${h}" is missing; the headings are the contract other skills read`, file)
  for (const s of p.sections) if (!schema.labels.has(s.title)) report.warn("P002", `heading "## ${s.title}" is not in the template; a skill will not read it`, file, s.line)

  // P005 aliases
  for (const a of p.aliasesUsed) report.warn("P005", `"${a.from}" is an older label; read as "${a.to}". Run \`sdlc profile migrate\` to rename it`, file, a.line)

  // P003/P004 labels
  for (const [heading, labels] of schema.labels) {
    const sec = p.sections.find((s) => s.title === heading)
    if (!sec) continue
    const present = p.fieldsBySection.get(heading) ?? []
    const names = new Set(present.map((f) => f.label))
    for (const l of labels) {
      if (names.has(l.label) || l.optional) continue
      if (l.label === "Check (fast)" && p.aliasesUsed.some((a) => a.to === "Check (full)")) {
        report.info("P006", `"Check (fast)" is absent; the gate is treated as one command (same as full)`, file, sec.line)
        continue
      }
      report.error("P003", `field "${l.label}" is missing under "## ${heading}"; write \`none\` rather than deleting the line (\`sdlc profile migrate\` adds it)`, file, sec.line)
    }
    const known = new Set(labels.map((l) => l.label))
    for (const f of present) if (!known.has(f.label)) report.warn("P004", `field "${f.label}" under "## ${heading}" is not in the template; no skill reads it`, file, f.line)
  }
  // the labels skills read are required whatever the template says
  for (const [heading, labels] of Object.entries(CORE_PROFILE_LABELS)) {
    const present = new Set((p.fieldsBySection.get(heading) ?? []).map((f) => f.label))
    for (const l of labels) if (!present.has(l) && have.has(heading)) report.error("P017", `"${l}" under "## ${heading}" is read by the skills and cannot be dropped, even by a template override`, file)
  }

  // P007 placeholders
  p.lines.forEach((l, i) => {
    for (const ph of placeholders(l)) report.error("P007", `placeholder ${ph} was never filled in`, file, i + 1)
  })

  // P008 vocabularies, from the template
  for (const [heading, labels] of schema.labels) {
    for (const l of labels) {
      if (!l.choices) continue
      const v = p.get(heading, l.label)
      if (v === undefined || v === "" || placeholders(v).length) continue
      const pv = plain(v)
      if (/^(none|n\/a)\b/i.test(pv) || matchesChoice(pv, l.choices)) continue
      report.add(CORE_VOCAB.has(l.label) ? "error" : "info", "P008", `"${l.label}" is "${v}"; the template offers ${l.choices.join(" | ")}`, file, p.fieldLine(heading, l.label))
    }
  }
  const level = p.get("Accessibility", "Level")
  if (level && /^A\b(?!A)/.test(plain(level))) report.error("P009", `accessibility level "A" is not available: AA is the floor`, file, p.fieldLine("Accessibility", "Level"))

  // P010 project number
  const num = p.get("Board", "Project number")
  if (num !== undefined && !/^(`?\d+`?|none)\b/i.test(num.trim())) report.error("P010", `"Project number" must be a number or \`none\`, got "${num}"`, file, p.fieldLine("Board", "Project number"))

  if (!opts.checkFilesystem) return report

  // P011/P012 commit authority vs deny list
  const settings = join(p.root, ".claude", "settings.json")
  if (existsSync(settings)) {
    try {
      const s = JSON.parse(readFileSync(settings, "utf8"))
      const deny: string[] = s?.permissions?.deny ?? []
      const deniesCommit = deny.some((d) => /^Bash\(git commit/.test(d))
      const deniesAdd = deny.some((d) => /^Bash\(git add/.test(d))
      const authority = p.get("Version control", "Commit authority") ?? ""
      if (/^ask-per-item/.test(authority) && deniesCommit) report.error("P011", `Commit authority is ask-per-item but .claude/settings.json denies git commit; the question can never be answered yes`, file, p.fieldLine("Version control", "Commit authority"))
      if (deniesAdd) report.info("P012", `.claude/settings.json denies git add, so prep-commit's "staged" disposition is unavailable here`, file)
    } catch {
      report.warn("P013", `.claude/settings.json does not parse`, settings)
    }
  }

  // P014 decision log path
  const logPath = commandIn(p.get("Decision log", "Path"))
  if (logPath && !existsSync(join(p.root, logPath))) report.error("P014", `decision log "${logPath}" does not exist; cited IDs will resolve to nothing`, file, p.fieldLine("Decision log", "Path"))

  // P015 visual surface none on a repo that plainly has one
  const render = p.get("Visual surface", "Render command") ?? ""
  if (/^none\b/i.test(render)) {
    const uiDirs = ["src/routes", "app", "apps/web", "src/components", "src/ui", "pages"].filter((d) => existsSync(join(p.root, d)))
    if (uiDirs.length) report.warn("P015", `Render command is none but ${uiDirs.join(", ")} exist; a repo with a UI and no render command is a profile bug`, file, p.fieldLine("Visual surface", "Render command"))
  }

  // P016 commands resolvable
  const miseTasks = miseTaskNames(p.root)
  for (const label of COMMAND_FIELDS) {
    const cmd = commandIn(p.get("Commands", label))
    if (!cmd || /^same\b/i.test(cmd)) continue
    const first = cmd.split(/\s+/)[0]!
    if (first === "mise" && miseTasks) {
      const m = /^mise\s+(?:run\s+)?([^\s]+)/.exec(cmd)
      if (m && !miseTasks.has(m[1]!)) report.error("P016", `"${label}" runs mise task "${m[1]}" which mise does not list`, file, p.fieldLine("Commands", label))
    } else if (!RUNNERS.has(first) && !onPath(first)) {
      report.info("P016", `"${label}" starts with "${first}", which is not on PATH on this machine`, file, p.fieldLine("Commands", label))
    }
  }
  return report
}

// Never interpolate a profile value into a shell string: the profile is repo
// content, and a lint must not execute it.
function onPath(bin: string): boolean {
  if (!/^[A-Za-z0-9_./-]+$/.test(bin)) return false
  return Bun.which(bin) !== null
}

function miseTaskNames(root: string): Set<string> | undefined {
  if (!existsSync(join(root, "mise.toml")) && !existsSync(join(root, ".mise.toml"))) return undefined
  const r = spawnSync("mise", ["tasks", "ls", "--json"], { cwd: root, encoding: "utf8" })
  if (r.status !== 0 || !r.stdout) return undefined
  try {
    return new Set((JSON.parse(r.stdout) as { name: string }[]).map((t) => t.name))
  } catch {
    return undefined
  }
}

// `sdlc profile migrate`: rename aliased labels and add missing fields with a
// placeholder, in place. Nothing is removed and no value is changed.
export function profileMigrate(args: Args): number {
  const path = str(args, "profile") ?? findProfile()
  if (!path) throw new Error("no .claude/sdlc.md found (or pass --profile)")
  const p = loadProfile(path)
  const text = readFileSync(path, "utf8")
  const { result, changes } = migrateProfileText(text, p)
  for (const c of changes) console.log(c)
  if (!changes.length) {
    console.log("profile migrate: nothing to change")
    return 0
  }
  if (bool(args, "dry-run")) {
    console.log(`profile migrate: ${changes.length} change(s) not written (--dry-run)`)
    return 0
  }
  require("node:fs").writeFileSync(path, result)
  console.log(`profile migrate: ${changes.length} change(s) written to ${path}; fill every <fill in> and run \`sdlc profile lint\``)
  return 0
}

export function migrateProfileText(text: string, p: Profile): { result: string; changes: string[] } {
  const schema = profileSchema(p.root)
  const lines = text.replace(/\r\n/g, "\n").split("\n")
  const changes: string[] = []
  for (const a of p.aliasesUsed) {
    const i = a.line - 1
    lines[i] = lines[i]!.replace(`**${a.from}:**`, `**${a.to}:**`).replace(`**${a.from}**:`, `**${a.to}:**`)
    changes.push(`renamed "${a.from}" to "${a.to}" (line ${a.line})`)
  }
  // insert missing labels at the end of each section, missing sections at the end
  const secs = p.sections
  const inserts: { at: number; text: string }[] = []
  for (const [heading, labels] of schema.labels) {
    const sec = secs.find((s) => s.title === heading)
    const present = new Set((p.fieldsBySection.get(heading) ?? []).map((f) => f.label))
    const missing = labels.filter((l) => !present.has(l.label) && !l.optional)
    if (!missing.length) continue
    const block = missing.map((l) => `- **${l.label}:** <fill in: ${l.placeholder.replace(/^<|>$/g, "")}>`)
    if (sec) {
      // end of section: last non-blank line index within [start, end)
      let at = sec.end
      while (at > sec.start && lines[at - 1]!.trim() === "") at--
      inserts.push({ at, text: block.join("\n") })
      changes.push(`added ${missing.length} field(s) under "## ${heading}": ${missing.map((m) => m.label).join(", ")}`)
    } else {
      inserts.push({ at: lines.length, text: `\n## ${heading}\n\n${block.join("\n")}` })
      changes.push(`added heading "## ${heading}" with ${missing.length} field(s)`)
    }
  }
  for (const ins of inserts.sort((a, b) => b.at - a.at)) lines.splice(ins.at, 0, ins.text)
  return { result: lines.join("\n"), changes }
}
