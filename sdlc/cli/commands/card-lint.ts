import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { type Args, bool, str } from "../lib/args.ts"
import { applyConfig, loadConfig } from "../lib/config.ts"
import { type Field, bodyText, fields, listItems, placeholders, section, sections, splitLines } from "../lib/markdown.ts"
import { commandIn, findProfile, loadProfile } from "../lib/profile.ts"
import { Report } from "../lib/report.ts"
import { type CardSchema, cardSchema, templateSource } from "../lib/template.ts"
import { decisionIds } from "./decisions-lint.ts"

const PLACEHOLDER_WORDS = /\b(TBD|TBC|decide during the build|as appropriate|a sensible default|or similar|to be decided|figure out later)\b/i
const TASK_VERBS = /^(add|implement|create|write|refactor|update|build|make|wire|hook up|change|fix)\b/i
const MEASURABLE = /\d+(\.\d+)?:1|\d+ ?(px|dp|ms|%)|p\d\d|focus (indicator|ring|treatment)|contrast|measured by|rendered at/i

export interface CardLintOptions {
  ready: boolean
  title?: string
  root?: string
  schema?: CardSchema
  trivialSchema?: CardSchema
  resolveIds?: (ids: string[]) => string[] // returns the unresolved ones
}

export async function cardLint(args: Args): Promise<Report> {
  const [src] = args.positional
  const item = str(args, "item")
  if (!src && !item) throw new Error("usage: sdlc card lint <file|-> [--ready] [--title <t>] | sdlc card lint --item <PVTI_> [--ready]")
  let text: string
  let title = str(args, "title")
  if (item) {
    // The title carries the [Trivial] prefix and the body lives on the draft,
    // so lint a board card from both.
    const { providerFromProfile } = await import("./board.ts")
    const provider = await providerFromProfile(str(args, "profile"))
    const found = (await provider.items()).find((i) => i.itemId === item)
    if (!found?.draftId) throw new Error(`no draft card ${item} on the board`)
    text = (await provider.getDraft(found.draftId)).body
    title = title ?? found.title
  } else {
    text = src === "-" ? readFileSync(0, "utf8") : readFileSync(src!, "utf8")
  }
  const report = new Report("card lint", bool(args, "json"))
  const profilePath = str(args, "profile") ?? findProfile()
  let resolveIds: CardLintOptions["resolveIds"]
  let root: string | undefined
  if (profilePath) {
    const p = loadProfile(profilePath)
    root = p.root
    const logRel = commandIn(p.get("Decision log", "Path"))
    if (logRel && existsSync(join(p.root, logRel))) {
      const known = new Set(decisionIds(readFileSync(join(p.root, logRel), "utf8")))
      resolveIds = (ids) => ids.filter((i) => !known.has(i))
    }
  }
  if (root && templateSource("card.md", root) === "repo") report.info("C000", `card template overridden by this repo; checking against it`)
  lintCard(text, report, { ready: bool(args, "ready"), title, root, resolveIds }, item ?? (src === "-" ? "<stdin>" : src!))
  if (root) applyConfig(report, loadConfig(root))
  return report
}

export function lintCard(text: string, report: Report, opts: CardLintOptions, file = "<card>"): Report {
  const lines = splitLines(text)
  const secs = sections(lines)
  const firstBody = secs.find((s) => s.level >= 2)
  const frontEnd = firstBody ? firstBody.line - 1 : lines.length
  const front = fields(lines, 0, frontEnd)
  const h1 = secs.find((s) => s.level === 1)
  const title = opts.title ?? h1?.title ?? ""
  const trivial = /^\[Trivial\]/.test(title)
  const schema = trivial ? (opts.trivialSchema ?? cardSchema(opts.root, "trivial-card.md")) : (opts.schema ?? cardSchema(opts.root))

  // C001/C002 front matter, from the template
  const surface = fieldOf(front, "Surface")
  if (surface && !fieldOf(front, "Visual") && / — /.test(surface.value)) {
    report.add(opts.ready ? "error" : "warn", "C002", `Surface carries the visual class after an em-dash; split it into **Surface:** and **Visual:**`, file, surface.line)
    front.push({ label: "Visual", value: surface.value.split(" — ").pop()!.trim(), line: surface.line })
  }
  for (const f of schema.front) {
    if (f.optional || fieldOf(front, f.label)) continue
    report.error("C001", `front matter field **${f.label}:** is missing (write \`none\` or "nothing" rather than omitting it)`, file, 1)
  }
  const known = new Set(schema.front.map((f) => f.label.toLowerCase()))
  for (const f of front) if (!known.has(f.label.toLowerCase())) report.warn("C016", `front matter field **${f.label}:** is not in the card template`, file, f.line)

  // C003 visual class, C004 data class
  const visual = fieldOf(front, "Visual")
  const visualClasses = schema.visualClasses
  if (visual && !visualClasses.some((c) => visual.value.replace(/[`*]/g, "").trim().toLowerCase().startsWith(c))) report.error("C003", `Visual must be one of: ${visualClasses.join(" | ")} (from the card template); got "${visual.value}"`, file, visual.line)
  const data = fieldOf(front, "Data")
  const dataClasses = schema.dataClasses
  if (data && !dataClasses.some((c) => new RegExp(`\\b${c}\\b`, "i").test(data.value))) report.error("C004", `Data must name a migration class (${dataClasses.join(" | ")}, from the card template); got "${data.value}"`, file, data.line)

  // sections
  const ac = section(secs, "Acceptance Criteria") ?? section(secs, "Acceptance criteria")
  const outOfScope = section(secs, "Out of scope")
  const openQ = section(secs, "Open questions")
  const options = section(secs, "Options considered")
  const templateSections = new Set(schema.sections.map((s) => s.title.toLowerCase()))
  for (const s of secs.filter((x) => x.level === 2)) if (!templateSections.has(s.title.toLowerCase())) report.warn("C016", `section "## ${s.title}" is not in the card template`, file, s.line)

  // C005 AC numbering and shape
  const acItems: { n: number; text: string; line: number }[] = []
  if (ac) {
    for (const item of listItems(lines, ac.start, ac.end).filter((i) => i.indent === 0)) {
      const m = /^\*\*AC(\d+):\*\*\s*(.*)$/.exec(item.text)
      if (!m) {
        report.error("C005", `acceptance criterion is not in the form \`- **ACn:** <criterion>\`: "${item.text.slice(0, 60)}"`, file, item.line)
        continue
      }
      acItems.push({ n: Number(m[1]), text: m[2]!, line: item.line })
    }
    acItems.forEach((it, i) => {
      if (it.n !== i + 1) report.error("C005", `AC numbering breaks at position ${i + 1}: found AC${it.n}`, file, it.line)
      if (TASK_VERBS.test(it.text)) report.warn("C014", `AC${it.n} reads as a task, not an observable outcome: "${it.text.slice(0, 60)}"`, file, it.line)
      if (PLACEHOLDER_WORDS.test(it.text)) report.error("C006", `AC${it.n} contains a placeholder phrase: "${PLACEHOLDER_WORDS.exec(it.text)?.[0]}"`, file, it.line)
    })
  }

  // C006 placeholders anywhere, except in the closing sections, which are
  // filled at close and may still carry the template's guidance at handover.
  const closingTitles = new Set(schema.sections.filter((s) => s.closing).map((s) => s.title.toLowerCase()))
  const inClosing = (i: number) => secs.some((s) => s.level === 2 && closingTitles.has(s.title.toLowerCase()) && i + 1 >= s.start && i + 1 <= s.end)
  // Placeholder phrases count where a decision is made: the front matter, In
  // scope and the criteria. Template <placeholders> count everywhere outside
  // the closing sections.
  const inScope = section(secs, "In scope")
  const decisionZone = (i: number) => i + 1 <= frontEnd || (inScope && i + 1 >= inScope.start && i + 1 <= inScope.end) || (ac && i + 1 >= ac.start && i + 1 <= ac.end)
  lines.forEach((l, i) => {
    if (/^\[\/\/\]:\s*#/.test(l) || inClosing(i)) return
    const m = PLACEHOLDER_WORDS.exec(l)
    if (m && decisionZone(i) && !(ac && i + 1 >= ac.start && i + 1 <= ac.end)) report.add(opts.ready ? "error" : "warn", "C006", `placeholder phrase "${m[0]}" is a decision moved onto the builder`, file, i + 1)
    for (const ph of placeholders(l)) report.add(opts.ready ? "error" : "warn", "C006", `template placeholder ${ph} was never filled in`, file, i + 1)
  })

  // C010 trivial track
  if (trivial) {
    if (acItems.length) report.error("C010", `a [Trivial] card has acceptance criteria; drop the prefix or the criteria`, file, ac?.line)
    if (outOfScope && bodyText(lines, outOfScope.start, outOfScope.end)) report.error("C010", `a [Trivial] card has an Out of scope list; drop the prefix or the list`, file, outOfScope.line)
  }

  // C011 title
  if (title && title.length > 90) report.warn("C011", `title is ${title.length} characters; the board column is unreadable past about 90`, file, h1?.line)

  // C015 options considered labels
  if (options) {
    for (const item of listItems(lines, options.start, options.end)) {
      if (!/^(Decided|Rejected|Risk):/.test(item.text.replace(/\*\*/g, ""))) report.warn("C015", `Options considered line should start with Decided:, Rejected: or Risk:`, file, item.line)
    }
  }

  // C013 decision ids resolve
  const decisions = fieldOf(front, "Decisions")
  if (decisions && opts.resolveIds) {
    const ids = [...decisions.value.matchAll(/\b[A-Z]{1,5}-?\d+\b/g)].map((m) => m[0])
    for (const u of opts.resolveIds(ids)) report.error("C013", `decision ${u} does not resolve in the decision log`, file, decisions.line)
  }

  // readiness
  if (opts.ready) {
    if (openQ && bodyText(lines, openQ.start, openQ.end)) report.error("C007", `Open questions is not empty; a card with an open question is not ready (make it a spike, or park it)`, file, openQ.line)
    if (!trivial) {
      for (const s of schema.sections) {
        if (s.optional || s.closing) continue
        const found = section(secs, s.title)
        if (!found || !bodyText(lines, found.start, found.end)) {
          const why = s.title === "Out of scope" ? "an unwritten boundary is not a boundary" : s.title === "Acceptance Criteria" ? "a non-trivial card needs at least one, or the [Trivial] prefix" : "the template requires it"
          report.error("C012", `"## ${s.title}" is missing or empty; ${why}`, file, found?.line ?? 1)
        }
      }
      if (ac && !acItems.length) report.error("C012", `no acceptance criteria; a non-trivial card needs at least one, or the [Trivial] prefix`, file, ac.line)
    }
    if (data && /\b(structural|breaking)\b/i.test(data.value) && !acItems.some((a) => /migrat/i.test(a.text))) {
      report.error("C008", `Data is ${/structural|breaking/i.exec(data.value)?.[0]} but no acceptance criterion names the migration; the migration is a deliverable`, file, data.line)
    }
    if (visual && !/^none\b/i.test(visual.value) && !acItems.some((a) => MEASURABLE.test(a.text))) {
      report.warn("C009", `Visual is "${visual.value}" but no acceptance criterion states a measurable property (a contrast ratio, a target size with its gap, a focus indicator with its numbers)`, file, visual.line)
    }
  }

  return report
}

function fieldOf(fs: Field[], label: string) {
  return fs.find((f) => f.label.toLowerCase() === label.toLowerCase())
}
