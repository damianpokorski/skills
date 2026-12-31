import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { type Args, bool, list, str } from "../lib/args.ts"
import { applyConfig, loadConfig } from "../lib/config.ts"
import { bodyText, fields, sections, splitLines } from "../lib/markdown.ts"
import { commandIn, findProfile, loadProfile } from "../lib/profile.ts"
import { Report } from "../lib/report.ts"
import { type DecisionSchema, decisionSchema, templateSource } from "../lib/template.ts"


export interface Entry {
  id: string
  n: number
  title: string
  line: number
  level: number
  separator: string
  fields: Map<string, { value: string; line: number }>
  body: string
}

// Heading shapes accepted: `## D-3 — title`, `### D-3 - title`, `## D-3: title`.
const HEADING = /^(#{2,4})\s+((?:[A-Z]{1,5}-?)\d+)\s*([—–:-])\s*(.+?)\s*$/

export function parseEntries(text: string): Entry[] {
  const lines = splitLines(text)
  const out: Entry[] = []
  for (const s of sections(lines)) {
    const m = HEADING.exec(lines[s.line - 1]!)
    if (!m) continue
    const fs = new Map<string, { value: string; line: number }>()
    for (const f of fields(lines, s.start, s.end)) fs.set(f.label.toLowerCase(), { value: f.value, line: f.line })
    out.push({ id: m[2]!, n: Number(/\d+/.exec(m[2]!)![0]), title: m[4]!, line: s.line, level: m[1]!.length, separator: m[3]!, fields: fs, body: bodyText(lines, s.start, s.end) })
  }
  return out
}

export function decisionIds(text: string): string[] {
  const es = parseEntries(text)
  if (es.length) return es.map((e) => e.id)
  return [...new Set([...text.matchAll(/(?:^|\|\s*|\*\*|-\s+)((?:[A-Z]{1,5}-?)\d+)\b/gm)].map((m) => m[1]!))]
}

export function decisionsLint(args: Args): Report {
  const report = new Report("decisions lint", bool(args, "json"))
  const profilePath = str(args, "profile") ?? findProfile()
  let root = process.cwd()
  let logPath = str(args, "log")
  let legacy = false
  if (profilePath) {
    const p = loadProfile(profilePath)
    root = p.root
    legacy = loadConfig(root).legacy?.decisions === true
    if (!logPath) {
      const rel = commandIn(p.get("Decision log", "Path"))
      if (!rel) throw new Error("the profile names no decision log (Decision log → Path)")
      logPath = join(root, rel)
    }
  }
  if (!logPath) throw new Error("no profile found and no --log given")
  if (!existsSync(logPath)) throw new Error(`decision log not found: ${logPath}`)
  const citeFiles = list(args, "cite")
  const claude = join(root, "CLAUDE.md")
  if (existsSync(claude) && !citeFiles.includes(claude)) citeFiles.unshift(claude)
  const cites = citeFiles.filter(existsSync).map((f) => ({ file: f, text: readFileSync(f, "utf8") }))
  if (templateSource("decision-entry.md", root) === "repo") report.info("L000", `decision template overridden by this repo; checking against it`, logPath)
  const idFormat = profilePath ? loadProfile(profilePath).get("Decision log", "ID format") : undefined
  lintDecisions(readFileSync(logPath, "utf8"), report, { cites, verify: bool(args, "verify"), strict: bool(args, "strict"), legacy, schema: decisionSchema(root), idPrefix: idPrefixOf(idFormat) }, logPath)
  applyConfig(report, loadConfig(root))
  return report
}

export interface DecisionsLintOptions {
  cites: { file: string; text: string }[]
  verify?: boolean
  strict?: boolean // field findings become errors
  legacy?: boolean // field findings become notes
  schema?: DecisionSchema
  idPrefix?: string // from the profile's ID format (D-N -> "D", ADR-N -> "ADR")
}

// `D-N`, `ADR-N`, `DEC-001` -> the letters before the number.
export function idPrefixOf(format?: string): string {
  const m = /([A-Z]{1,5})-?(N|\d)/i.exec((format ?? "").replace(/`/g, ""))
  return m ? m[1]!.toUpperCase() : "D"
}

export function lintDecisions(text: string, report: Report, opts: DecisionsLintOptions, file = "<log>"): Report {
  const entries = parseEntries(text)
  const schema = opts.schema ?? decisionSchema()
  // A log where no entry carries a Status line predates the template. Its
  // field findings are one summary, not one line per entry, unless --strict.
  const legacy = opts.legacy || (!opts.strict && entries.length > 0 && !entries.some((e) => e.fields.has("status")))
  const fieldLevel = opts.strict ? "error" : legacy ? "info" : "warn"
  if (legacy && !opts.legacy && entries.length) report.warn("L000", `the log predates the template (no entry has a Status line); field findings are notes. Set legacy.decisions in .claude/sdlc.json to silence this, or migrate the entries`, file, 1)
  if (!entries.length) {
    const inline = new Set(decisionIds(text))
    if (!inline.size) {
      report.error("L001", `no entries found; an entry is a heading of the form \`${"#".repeat(schema.level)} D-<n> ${schema.separator} <rule>\``, file, 1)
      return report
    }
    report.add(legacy ? "info" : "warn", "L001", `entries are inline (${inline.size} IDs found) rather than headings, so only ID resolution is checked`, file, 1)
    for (const c of opts.cites) {
      splitLines(c.text).forEach((l, i) => {
        for (const m of l.matchAll(new RegExp(`\\b${opts.idPrefix ?? "D"}-?\\d+\\b`, "g"))) if (!inline.has(m[0])) report.error("L008", `${m[0]} is cited but has no entry in the log`, c.file, i + 1)
      })
    }
    return report
  }
  const ids = new Map<string, Entry>()

  for (const e of entries) {
    if (ids.has(e.id)) report.error("L002", `${e.id} is defined twice (also at line ${ids.get(e.id)!.line}); IDs are never reused`, file, e.line)
    else ids.set(e.id, e)
  }
  const sorted = [...entries].sort((a, b) => a.n - b.n)
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]!.n !== sorted[i - 1]!.n + 1) report.warn("L003", `IDs jump from ${sorted[i - 1]!.id} to ${sorted[i]!.id}; a gap usually means an entry was deleted rather than marked superseded`, file, sorted[i]!.line)
  }
  for (const e of entries) {
    if (e.level !== schema.level) report.add(fieldLevel, "L004", `${e.id} uses a level-${e.level} heading; the template uses level ${schema.level}`, file, e.line)
    if (e.separator !== schema.separator) report.add(fieldLevel, "L005", `${e.id} separates ID and title with "${e.separator}"; the template uses "${schema.separator}"`, file, e.line)
  }

  const required = schema.fields.filter((f) => !f.optional).map((f) => f.label)
  for (const e of entries) {
    const status = e.fields.get("status")
    const isGap = (status?.value ?? "").toLowerCase().startsWith("gap")
    for (const label of required) {
      const l = label.toLowerCase()
      if (l === "revisit when") continue // conditional, below
      if (l === "what lost" && isGap) continue // a gap accepts a shortfall; nothing was chosen over something
      if (!e.fields.get(l)) report.add(fieldLevel, "L006", `${e.id} has no **${label}:** line`, file, e.line)
    }
    if (status) {
      const s = status.value.toLowerCase()
      if (!schema.statuses.some((x) => s.startsWith(x))) report.add(fieldLevel, "L006", `${e.id} Status "${status.value}" is not one of ${schema.statuses.join(" | ")} (from the decision template)`, file, status.line)
      if (s.startsWith("gap") && !e.fields.get("revisit when")) report.error("L006", `${e.id} is a gap with no **Revisit when:**; a gap without one becomes permanent by accident`, file, e.line)
      const sup = /superseded by\s+((?:[A-Z]{1,5}-?)\d+)/i.exec(status.value)
      if (sup && !ids.has(sup[1]!)) report.error("L007", `${e.id} is superseded by ${sup[1]} which does not exist`, file, status.line)
    }
    if (!e.fields.get("what lost") && /\bshould\b/i.test(e.title)) report.warn("L011", `${e.id} reads as an idea ("should" in the title, nothing lost); a decision has an alternative that lost`, file, e.line)
  }

  const prefix = opts.idPrefix ?? "D"
  const idRe = /\b(?:[A-Z]{1,5}-?)\d+\b/g
  const cited = new RegExp(`^${prefix}-?\\d+$`)
  for (const c of opts.cites) {
    const clines = splitLines(c.text)
    let on = false
    const deviationLines = new Set<number>()
    clines.forEach((l, i) => {
      if (/^#{2,4}\s+Where this repo deviates/i.test(l)) on = true
      else if (/^#{1,4}\s/.test(l)) on = false
      else if (on) deviationLines.add(i)
    })
    clines.forEach((l, i) => {
      for (const m of l.matchAll(idRe)) {
        const id = m[0]
        if (!cited.test(id) && !ids.has(id)) continue
        if (!ids.has(id)) report.add(deviationLines.has(i) ? "error" : "warn", "L008", `${id} is cited but has no entry in the log`, c.file, i + 1)
      }
    })
    const listed = new Set([...c.text.matchAll(idRe)].map((m) => m[0]))
    for (const e of entries) {
      const s = e.fields.get("status")?.value.toLowerCase() ?? ""
      if (s.startsWith("deviation") && !listed.has(e.id) && /Where this repo deviates/i.test(c.text)) report.warn("L010", `${e.id} is a deviation but is not on the deviation list in ${c.file}`, file, e.line)
    }
  }

  if (opts.verify) {
    const verifies = entries.filter((e) => /\bVERIFY\b/.test(e.body))
    for (const e of verifies) report.info("L012", `${e.id} carries VERIFY: ${(e.fields.get("verify")?.value ?? e.title).slice(0, 100)}`, file, e.line)
    if (!verifies.length) report.info("L012", `no VERIFY markers; either every entry rests on confirmed behaviour, or nobody marked the assumptions`, file)
  }
  return report
}
