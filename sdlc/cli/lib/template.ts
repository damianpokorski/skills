import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { loadConfig } from "./config.ts"
import { type Field, fields, sections, splitLines } from "./markdown.ts"

const here = dirname(fileURLToPath(import.meta.url))
export const BUILTIN_TEMPLATES = join(here, "..", "..", "templates")

// A repo may override any template by placing a file of the same name in the
// directory its .claude/sdlc.json names (default .claude/sdlc/templates).
// The lints derive their schema from whichever copy wins, so a repo that
// changes a template changes its own lint without touching the plugin.
export function templateDirs(root?: string): string[] {
  const dirs: string[] = []
  if (root) {
    const cfg = loadConfig(root)
    dirs.push(join(root, cfg.templates ?? ".claude/sdlc/templates"))
  }
  dirs.push(BUILTIN_TEMPLATES)
  return dirs
}

export function templatePath(name: string, root?: string): string {
  for (const d of templateDirs(root)) {
    const p = join(d, name)
    if (existsSync(p)) return p
  }
  return join(BUILTIN_TEMPLATES, name)
}

export function templateSource(name: string, root?: string): "repo" | "plugin" {
  return templatePath(name, root).startsWith(BUILTIN_TEMPLATES) ? "plugin" : "repo"
}

export function readTemplate(name: string, root?: string): string {
  return readFileSync(templatePath(name, root), "utf8")
}

export interface SchemaField {
  label: string
  optional: boolean
  placeholder: string
  choices?: string[] // from an `a | b | c` placeholder, lower-cased
}

// `none | <structures> — additive | structural | breaking` yields the plain
// alternatives: angle-bracket descriptions dropped, the text after an em-dash
// kept, trailing explanations after ";" or "," dropped. A placeholder with no
// "|" has no vocabulary.
export function choices(placeholder: string): string[] | undefined {
  // strip one outer <...> pair, then any inner <descriptions>
  const inner = placeholder.replace(/^<([\s\S]*)>$/, "$1")
  if (!inner.includes("|")) return undefined
  const out = inner
    .split("|")
    .map((s) => s.replace(/<[^>]*>/g, "").trim())
    .map((s) => (s.includes("—") ? s.split("—").pop()!.trim() : s))
    .map((s) => s.split(/[;,(]/)[0]!.trim().toLowerCase())
    .filter((s) => s && !/^(or|and)\b/.test(s))
  return out.length >= 2 ? [...new Set(out)] : undefined
}

// A value matches a choice when it starts with it, or starts with its first
// word where that word is distinctive (three letters or more), so
// "waived; the tests are shape tests" matches "waived" and "AA, plus 2.4.13"
// matches "aa plus named aaa criteria".
export function matchesChoice(value: string, list: string[]): boolean {
  const v = value.replace(/[`*_]/g, "").trim().toLowerCase().replace(/\+/g, "plus")
  return list.some((c) => {
    const cc = c.replace(/\+/g, "plus")
    const first = cc.split(/[\s,]+/)[0]!
    return v.startsWith(cc) || (first.length >= 2 && (v === first || v.startsWith(first + " ") || v.startsWith(first + ",") || v.startsWith(first + ";") || v.startsWith(first + ".") || v.startsWith(first + "(") || v.startsWith(first + " (")))
  })
}

// A placeholder is optional when it says so: the explicit marker `[optional]`,
// or the words "optional" / "omit". The snapshot test pins the resulting schema.
const optionalText = (s: string) => /\[optional\]|\b(optional|omit)\b/i.test(s)

// Profile: level-2 headings and the labels under each. A label whose
// placeholder says "optional" is not required.
export interface ProfileSchema {
  headings: string[]
  labels: Map<string, SchemaField[]>
}

export function profileSchema(root?: string): ProfileSchema {
  const lines = splitLines(readTemplate("profile.md", root))
  const secs = sections(lines).filter((s) => s.level === 2)
  const labels = new Map<string, SchemaField[]>()
  for (const s of secs) {
    labels.set(
      s.title,
      fields(lines, s.start, s.end).map((f: Field) => ({ label: f.label, optional: /\[optional\]|\boptional\b/i.test(f.value), placeholder: f.value, choices: choices(f.value) })),
    )
  }
  return { headings: secs.map((s) => s.title), labels }
}

// The labels the skills themselves read. A repo template may add or remove
// anything else, but dropping one of these breaks a skill, so the lint
// requires them whatever the template says.
export const CORE_PROFILE_LABELS: Record<string, string[]> = {
  Commands: ["Check (full)"],
  "Version control": ["Commit authority"],
  "Decision log": ["Path", "ID format"],
  Board: ["Project number"],
  "Visual surface": ["Render command"],
}

// Card: front-matter fields (before the first level-2 heading) and sections.
// Sections after the close marker are appended at close and not required at
// handover. A section whose template body says "omit" is optional.
export interface CardSchema {
  front: SchemaField[]
  sections: { title: string; optional: boolean; closing: boolean }[]
  visualClasses: string[]
  dataClasses: string[]
}

export function cardSchema(root?: string, name = "card.md"): CardSchema {
  const lines = splitLines(readTemplate(name, root))
  const secs = sections(lines)
  const firstBody = secs.find((s) => s.level >= 2)
  const frontEnd = firstBody ? firstBody.line - 1 : lines.length
  const front = fields(lines, 0, frontEnd).map((f) => ({ label: f.label, optional: optionalText(f.value), placeholder: f.value, choices: choices(f.value) }))
  const closeMarker = lines.findIndex((l) => /appended at close/i.test(l))
  const out: CardSchema["sections"] = []
  for (const s of secs.filter((x) => x.level === 2)) {
    const body = lines.slice(s.start, s.end).join("\n")
    out.push({ title: s.title, optional: optionalText(body), closing: closeMarker !== -1 && s.line > closeMarker + 1 })
  }
  const visualClasses = front.find((f) => f.label.toLowerCase() === "visual")?.choices ?? ["none", "tokens only", "changed existing", "new states", "new surface", "new target tier"]
  const dataClasses = front.find((f) => f.label.toLowerCase() === "data")?.choices ?? ["none", "additive", "structural", "breaking"]
  return { front, sections: out, visualClasses, dataClasses }
}

// Decision entry: the heading shape and the fields.
export interface DecisionSchema {
  level: number
  separator: string
  fields: SchemaField[]
  statuses: string[] // first word of each Status alternative
}

export function decisionSchema(root?: string): DecisionSchema {
  const lines = splitLines(readTemplate("decision-entry.md", root))
  const head = lines.find((l) => /^#{2,4}\s+\S+\s*[—–:-]\s/.test(l)) ?? "### D-<n> — rule"
  const m = /^(#{2,4})\s+\S+\s*([—–:-])\s/.exec(head)!
  const secs = sections(lines)
  const s = secs[0]
  const fs = s ? fields(lines, s.start, s.end) : []
  const mapped = fs.map((f) => ({ label: f.label, optional: optionalText(f.value), placeholder: f.value, choices: choices(f.value) }))
  const statusChoices = mapped.find((f) => f.label.toLowerCase() === "status")?.choices
  return {
    level: m[1]!.length,
    separator: m[2]!,
    fields: mapped,
    statuses: statusChoices?.map((c) => c.split(/\s+/)[0]!) ?? ["decided", "deviation", "gap", "superseded", "amended"],
  }
}
