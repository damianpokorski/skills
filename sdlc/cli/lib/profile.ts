import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { loadConfig } from "./config.ts"
import { type Field, type Section, fields, sections, splitLines } from "./markdown.ts"

// Labels an older profile may carry, and the template label each now means.
// A lint reads the alias, warns, and treats it as the current label. A repo
// adds its own under "aliases" in .claude/sdlc.json.
export const ALIASES: Record<string, Record<string, string>> = {
  Commands: { "Check (the gate)": "Check (full)" },
  Accessibility: { "Font scaling": "Font scaling cap" },
}

export interface Profile {
  path: string
  root: string // repo root the profile belongs to
  lines: string[]
  sections: Section[]
  fieldsBySection: Map<string, Field[]>
  aliasesUsed: { section: string; from: string; to: string; line: number }[]
  get(section: string, label: string): string | undefined
  fieldLine(section: string, label: string): number | undefined
}

export function findProfile(from = process.cwd()): string | undefined {
  let dir = resolve(from)
  for (;;) {
    const p = join(dir, ".claude", "sdlc.md")
    if (existsSync(p)) return p
    const parent = dirname(dir)
    if (parent === dir) return undefined
    dir = parent
  }
}

export function rootOf(profilePath: string): string {
  return resolve(dirname(dirname(profilePath)))
}

export function loadProfile(path: string): Profile {
  const root = rootOf(path)
  const cfg = loadConfig(root)
  const aliases = mergeAliases(ALIASES, cfg.aliases)
  return parseProfile(readFileSync(path, "utf8"), path, aliases)
}

export function mergeAliases(a: Record<string, Record<string, string>>, b: Record<string, Record<string, string>>) {
  const out: Record<string, Record<string, string>> = {}
  for (const src of [a, b]) for (const [h, m] of Object.entries(src)) out[h] = { ...(out[h] ?? {}), ...m }
  return out
}

export function parseProfile(text: string, path = "<profile>", aliases = ALIASES): Profile {
  const lines = splitLines(text)
  const secs = sections(lines).filter((s) => s.level === 2)
  const map = new Map<string, Field[]>()
  const aliasesUsed: Profile["aliasesUsed"] = []
  for (const s of secs) {
    const fs = fields(lines, s.start, s.end).map((f) => {
      const alias = aliases[s.title]?.[f.label]
      if (alias) {
        aliasesUsed.push({ section: s.title, from: f.label, to: alias, line: f.line })
        return { ...f, label: alias }
      }
      return f
    })
    map.set(s.title, fs)
  }
  const root = path.startsWith("<") ? process.cwd() : rootOf(path)
  return {
    path,
    root,
    lines,
    sections: secs,
    fieldsBySection: map,
    aliasesUsed,
    get(section, label) {
      return map.get(section)?.find((x) => x.label.toLowerCase() === label.toLowerCase())?.value
    },
    fieldLine(section, label) {
      return map.get(section)?.find((x) => x.label.toLowerCase() === label.toLowerCase())?.line
    },
  }
}

// First backticked command in a field value, else the value up to an aside.
export function commandIn(value: string | undefined): string | undefined {
  if (!value) return undefined
  const m = /`([^`]+)`/.exec(value)
  const c = (m ? m[1]! : value.split(/\s—\s|\s-\s/)[0]!).trim()
  return c && !/^(none|n\/a)\b/i.test(c) ? c : undefined
}

// The gate command for a variant. `Check (fast)` of `same`, or absent, means
// the full command. Returns undefined when the profile names none.
export function gateCommand(p: Profile, variant: "full" | "fast"): string | undefined {
  const full = p.get("Commands", "Check (full)")
  const fast = p.get("Commands", "Check (fast)")
  const pick = variant === "fast" && fast && !/^`?same`?$/i.test(fast.trim()) ? fast : full
  return commandIn(pick)
}

export interface BoardCoords {
  owner: string
  ownerType: "user" | "org"
  number: number
}

export function boardCoords(p: Profile): BoardCoords | undefined {
  const owner = p.get("Board", "Owner") ?? ""
  const num = p.get("Board", "Project number") ?? ""
  const n = /\d+/.exec(num.replace(/`/g, ""))
  if (!n || /^none\b/i.test(num)) return undefined
  const login = /^`?([A-Za-z0-9_.-]+)`?/.exec(owner)?.[1]
  if (!login) return undefined
  // `<login>, user | org`: the owner type is the token after the comma.
  const typeToken = (owner.split(",")[1] ?? "").replace(/[`*]/g, "").trim().toLowerCase()
  return { owner: login, ownerType: /^org/.test(typeToken) ? "org" : "user", number: Number(n[0]) }
}
