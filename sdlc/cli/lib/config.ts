import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { Report } from "./report.ts"

// Per-repo configuration for the tool, at .claude/sdlc.json. This is how a
// repo deviates from the shared templates and rules without an upstream
// change: a rule is disabled with a decision ID, a label is aliased, a
// template directory overrides the plugin's.
export interface RepoConfig {
  // rule code -> reason, which must carry a decision ID (D-12, ADR-3, ...)
  disable: Record<string, string>
  // heading -> { old label -> template label }
  aliases: Record<string, Record<string, string>>
  // directory of template overrides, relative to the repo root
  templates?: string
  // a log written before the template: field checks become notes
  legacy?: { decisions?: boolean }
}

export const CONFIG_PATH = ".claude/sdlc.json"
const ID = /\b[A-Z]{1,5}-?\d+\b/

export function loadConfig(root: string): RepoConfig {
  const p = join(root, CONFIG_PATH)
  const cfg: RepoConfig = { disable: {}, aliases: {} }
  if (!existsSync(p)) return cfg
  let raw: any
  try {
    raw = JSON.parse(readFileSync(p, "utf8"))
  } catch (e) {
    throw new Error(`${CONFIG_PATH} does not parse: ${e instanceof Error ? e.message : String(e)}`)
  }
  return {
    disable: raw.disable ?? {},
    aliases: raw.aliases ?? {},
    templates: raw.templates,
    legacy: raw.legacy,
  }
}

// Disabled rules become notes that still name the reason, so a reader sees
// the deviation rather than silence. A disable with no decision ID is itself
// a finding: the deviation has not been recorded.
export function applyConfig(report: Report, cfg: RepoConfig, file = CONFIG_PATH) {
  const effective: Record<string, string> = {}
  for (const [code, reason] of Object.entries(cfg.disable)) {
    if (!ID.test(reason)) report.error("X001", `rule ${code} is disabled without a decision ID in the reason ("${reason}"); the disable is ignored until the deviation is recorded`, file)
    else effective[code] = reason
  }
  for (const f of report.findings) {
    const reason = effective[f.code]
    if (reason && f.level !== "info") {
      f.level = "info"
      f.message = `disabled (${reason}): ${f.message}`
    }
  }
}
