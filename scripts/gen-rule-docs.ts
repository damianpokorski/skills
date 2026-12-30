#!/usr/bin/env bun
// Generates sdlc/references/tool-rules.md from the rule codes in the tool's
// source, so the documented rule list cannot drift from the implemented one.
// Run: bun scripts/gen-rule-docs.ts [--check]
import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const root = join(import.meta.dir, "..")
const files = [
  ...readdirSync(join(root, "sdlc", "cli", "commands"))
    .filter((x) => x.endsWith(".ts") && !x.endsWith(".test.ts"))
    .map((x) => join(root, "sdlc", "cli", "commands", x)),
  join(root, "sdlc", "cli", "lib", "config.ts"),
]
const families: Record<string, string> = {
  P: "profile lint",
  C: "card lint",
  L: "decisions lint",
  D: "doctor",
  M: "commit-check and commit-plan",
  X: "repo configuration (.claude/sdlc.json)",
}

const rules = new Map<string, { level: string; message: string }>()
// report.error("P001", `...`), report.add(<expr>, "C006", `...`); the template
// literal may contain escaped backticks.
const re = /report\.(error|warn|info|add)\(\s*(?:[^"`]*?,\s*)?"([A-Z]\d{3})",\s*`((?:[^`\\]|\\.)*)`/g
for (const f of files) {
  const src = readFileSync(f, "utf8")
  for (const m of src.matchAll(re)) {
    const code = m[2]!
    if (rules.has(code)) continue
    const level = m[1] === "add" ? "varies" : m[1]!
    const message = m[3]!
      .replace(/\\`/g, "`")
      .replace(/\$\{[^}]*\}/g, "…")
      .replace(/\s+/g, " ")
      .replace(/\|/g, "\\|")
      .trim()
    rules.set(code, { level, message })
  }
}

const byFamily = new Map<string, string[]>()
for (const code of [...rules.keys()].sort()) {
  const r = rules.get(code)!
  const list = byFamily.get(code[0]!) ?? []
  list.push(`| \`${code}\` | ${r.level} | ${r.message} |`)
  byFamily.set(code[0]!, list)
}

const parts: string[] = [
  `# The tool's rules

Generated from \`sdlc/cli\` by \`scripts/gen-rule-docs.ts\`; do not edit by hand.
Each code can be disabled in a repo's \`.claude/sdlc.json\` with a decision ID.
"varies" means the level depends on \`--ready\`, \`--strict\`, a legacy log, or
which field is affected.`,
]
for (const [fam, name] of Object.entries(families)) {
  const list = byFamily.get(fam)
  if (!list) continue
  parts.push(`## ${name}\n\n| Code | Level | Message |\n| --- | --- | --- |\n${list.join("\n")}`)
}
const out = `${parts.join("\n\n")}\n`

const target = join(root, "sdlc", "references", "tool-rules.md")
if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8") !== out) {
    console.error("sdlc/references/tool-rules.md is out of date; run bun scripts/gen-rule-docs.ts")
    process.exit(1)
  }
  console.log("ok    tool-rules.md is current")
} else {
  writeFileSync(target, out)
  console.log(`wrote ${target} (${rules.size} rules)`)
}
