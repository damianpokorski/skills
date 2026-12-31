import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { type Args, bool, str } from "../lib/args.ts"
import { applyConfig, loadConfig } from "../lib/config.ts"
import { sections, splitLines } from "../lib/markdown.ts"
import { commandIn, findProfile, loadProfile } from "../lib/profile.ts"
import { type Finding, Report } from "../lib/report.ts"
import { idPrefixOf, lintDecisions } from "./decisions-lint.ts"
import { lintProfile } from "./profile-lint.ts"
import { decisionSchema } from "../lib/template.ts"

// The mechanical half of repo-review. Everything here is a check a tool can
// run; the judgment (is this deviation deliberate, does CLAUDE.md still
// describe the repo) stays with the skill. Output as text, JSON, or the
// findings template so repo-review can start from it.
export function doctor(args: Args): number {
  const root = str(args, "root") ?? (findProfile() ? loadProfile(findProfile()!).root : process.cwd())
  const format = str(args, "format") ?? (bool(args, "json") ? "json" : "text")
  const report = new Report("doctor", format === "json")
  runDoctor(root, report)
  applyConfig(report, loadConfig(root))
  if (format === "findings") {
    console.log(toFindings(report.findings))
    return report.exitCode()
  }
  return report.print()
}

const exists = (root: string, p: string) => existsSync(join(root, p))
const read = (root: string, p: string) => (exists(root, p) ? readFileSync(join(root, p), "utf8") : "")
const git = (root: string, a: string[]) => {
  const r = spawnSync("git", a, { cwd: root, encoding: "utf8" })
  return r.status === 0 ? r.stdout : ""
}
const tracked = (root: string, path: string) => git(root, ["ls-files", "--", path]).trim() !== ""
const firstExisting = (root: string, names: string[]) => names.find((n) => exists(root, n))

export function runDoctor(root: string, report: Report) {
  // D001 profile, then its lint
  const profilePath = join(root, ".claude", "sdlc.md")
  if (!existsSync(profilePath)) {
    report.error("D001", `no .claude/sdlc.md; run project-setup. Every other check assumes the profile`, ".claude/sdlc.md")
    return
  }
  const p = loadProfile(profilePath)
  lintProfile(p, report, { checkFilesystem: true })

  // decisions
  const logRel = commandIn(p.get("Decision log", "Path"))
  if (logRel && exists(root, logRel)) {
    const cites = [join(root, "CLAUDE.md")].filter(existsSync).map((f) => ({ file: f, text: readFileSync(f, "utf8") }))
    lintDecisions(read(root, logRel), report, { cites, verify: true, legacy: loadConfig(root).legacy?.decisions === true, schema: decisionSchema(root), idPrefix: idPrefixOf(p.get("Decision log", "ID format")) }, logRel)
  }

  // D002 plugin enabled
  const settingsText = read(root, ".claude/settings.json")
  let settings: any = {}
  try {
    settings = settingsText ? JSON.parse(settingsText) : {}
  } catch {
    report.warn("D002", ".claude/settings.json does not parse", ".claude/settings.json")
  }
  const enabled = Object.keys(settings.enabledPlugins ?? {})
  if (enabled.some((k) => /^sdlc-(core|delivery|board|design)@/.test(k))) report.error("D002", `.claude/settings.json enables the old four plugins; the practice is one plugin now: "sdlc@damianpokorski": true`, ".claude/settings.json")
  else if (!enabled.some((k) => /^sdlc@/.test(k))) report.info("D002", `.claude/settings.json does not enable sdlc@damianpokorski; fine if it is enabled at user level`, ".claude/settings.json")

  // D003 second linter or formatter (stack: Biome only)
  const pkgText = read(root, "package.json")
  let pkg: any = {}
  try {
    pkg = pkgText ? JSON.parse(pkgText) : {}
  } catch {
    report.warn("D003", "package.json does not parse", "package.json")
  }
  for (const [name, cmd] of Object.entries<string>(pkg.scripts ?? {})) {
    const m = /\b(eslint|prettier|oxlint|oxfmt)\b/.exec(cmd)
    // Prettier over files Biome does not format (markdown, yaml) is not a second formatter.
    if (m && !(m[1] === "prettier" && /\.(md|ya?ml|mdx)\b/.test(cmd) && !/\.(ts|tsx|js|jsx|json|css|svelte|vue)\b/.test(cmd))) report.error("D003", `script "${name}" invokes ${m[1]}; Biome is the only linter and formatter on the stack`, "package.json")
  }
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) }
  const hasCode = ["src", "apps", "packages", "app", "tsconfig.json"].some((d) => exists(root, d))
  for (const d of ["eslint", "prettier"]) if (deps[d]) report.warn("D003", `${d} is a dependency; a second formatter or linter is drift unless the decision log says otherwise`, "package.json")

  // D004 biome settings explicit; linter block present
  const biomeName = firstExisting(root, ["biome.json", "biome.jsonc"])
  if (hasCode && !biomeName) report.error("D004", `no biome.json; the stack formats and lints with Biome`, "biome.json")
  if (biomeName) {
    const b = read(root, biomeName)
    for (const key of ["indentStyle", "indentWidth", "lineWidth", "quoteStyle", "semicolons", "trailingCommas"]) {
      if (!new RegExp(`"${key}"`).test(b)) report.warn("D004", `${biomeName} leaves "${key}" implicit; a default that changes between Biome versions reformats the whole repo`, biomeName)
    }
    if (!/"linter"/.test(b)) report.error("D004", `${biomeName} has no "linter" block; most recommended rules default to warn and \`biome ci\` exits 0 on a warning`, biomeName)
    if (!/"vcs"/.test(b)) report.info("D004", `${biomeName} does not enable vcs integration (useIgnoreFile); Biome then needs a parallel ignore list`, biomeName)
  }

  // D005 CI lint fails on warnings
  const wfDir = join(root, ".github", "workflows")
  const workflows = existsSync(wfDir) ? readdirSync(wfDir).filter((f) => /\.ya?ml$/.test(f)) : []
  const allWf = workflows.map((f) => read(root, `.github/workflows/${f}`)).join("\n")
  if (/biome ci/.test(allWf) && !/--error-on-warnings/.test(allWf) && biomeName && !/"error"/.test(read(root, biomeName))) {
    report.warn("D005", `CI runs \`biome ci\` without --error-on-warnings and no rule group is raised to "error"; a warning-only lint is a green build that enforces nothing`, ".github/workflows")
  }

  // D006 hooks installed in this clone
  const hooksPath = git(root, ["config", "core.hooksPath"]).trim()
  const committedHooks = firstExisting(root, [".githooks", ".husky", ".vite-hooks"])
  if (committedHooks && !hooksPath) report.warn("D006", `${committedHooks}/ is committed but core.hooksPath is unset in this clone; the hooks protect nobody here`, committedHooks)

  // D007 commitlint, D008 release preset
  if (hasCode && !firstExisting(root, ["commitlint.config.js", "commitlint.config.ts", "commitlint.config.mjs", "commitlint.config.cjs", ".commitlintrc", ".commitlintrc.json", ".commitlintrc.yml"])) report.warn("D007", `no commitlint config; Conventional Commits are a convention here rather than an enforced one`, "commitlint.config.js")
  const rc = firstExisting(root, [".releaserc", ".releaserc.json", ".releaserc.yml", ".releaserc.yaml", ".releaserc.js", "release.config.js", "release.config.mjs"])
  if (rc) {
    const t = read(root, rc)
    if (!/conventionalcommits/.test(t)) report.error("D008", `${rc} does not pin "preset": "conventionalcommits"; under the default preset a feat!: commit cuts no release at all`, rc)
  } else if (pkgText && /semantic-release/.test(pkgText)) report.warn("D008", `semantic-release is a dependency but no .releaserc was found`, ".releaserc.json")

  // D009 .scratch, D010 TODO/checklists, D011 CHANGELOG
  if (tracked(root, ".scratch")) report.error("D009", `.scratch/ is tracked; it is the ticket directory the practice bans unless ignored`, ".scratch")
  const gi = read(root, ".gitignore")
  if (!/^\/?\.scratch(\/|\/\*\*)?$/m.test(gi)) report.warn("D009", `.gitignore does not list .scratch/; the prototype skill writes there`, ".gitignore")
  for (const f of git(root, ["ls-files", "--", "*.md"]).split("\n").filter(Boolean)) {
    if (/^(docs\/)?TODO\.md$/i.test(f)) report.error("D010", `${f} is a backlog in a file; the backlog is a board`, f)
    if (f.startsWith(".github/")) continue
    const t = read(root, f)
    const n = (t.match(/^\s*- \[ \]/gm) ?? []).length
    if (n >= 5) report.warn("D010", `${f} holds ${n} unchecked checklist items; a markdown checklist is a second backlog`, f)
  }
  if (tracked(root, "CHANGELOG.md")) report.warn("D011", `CHANGELOG.md is committed; release notes live on the Releases page`, "CHANGELOG.md")

  // D012 workflows: named in CLAUDE.md exist; pinned; hardened
  const claude = read(root, "CLAUDE.md")
  const allTracked = git(root, ["ls-files"]).split("\n")
  for (const name of new Set(claude.match(/\b[a-z0-9-]+\.yml\b/g) ?? [])) {
    if (workflows.includes(name)) continue
    if (allTracked.some((f) => f === name || f.endsWith(`/${name}`))) continue
    report.warn("D012", `CLAUDE.md names ${name} but no such file exists in the repo`, "CLAUDE.md")
  }
  for (const f of workflows) {
    const t = read(root, `.github/workflows/${f}`)
    const unpinned = [...t.matchAll(/uses:\s*([^\s@]+)@([^\s#]+)/g)].filter((m) => !/^[0-9a-f]{40}$/.test(m[2]!) && !m[1]!.startsWith("./")).map((m) => `${m[1]}@${m[2]}`)
    if (unpinned.length) report.warn("D012", `${f}: ${unpinned.length} action(s) pinned to a tag, not a commit SHA: ${[...new Set(unpinned)].slice(0, 4).join(", ")}${unpinned.length > 4 ? ", ..." : ""}`, `.github/workflows/${f}`)
    if (!/^\s*permissions:/m.test(t)) report.warn("D012", `${f} sets no permissions: (workflow or job level); the token carries the repository default into every action`, `.github/workflows/${f}`)
    if (!/timeout-minutes:/.test(t)) report.warn("D012", `${f} has a job with no timeout-minutes; the default is six hours`, `.github/workflows/${f}`)
  }
  if (hasCode && !workflows.length) report.warn("D012", `no .github/workflows; CI is the backstop for hooks nobody installed`, ".github/workflows")

  // D013 dependabot, D014 PR template, D015 coverage
  const dep = read(root, ".github/dependabot.yml")
  if (hasCode && !dep) report.warn("D013", `no .github/dependabot.yml`, ".github/dependabot.yml")
  if (dep && !/github-actions/.test(dep)) report.warn("D013", `dependabot.yml does not cover github-actions; pinned SHAs do not update themselves`, ".github/dependabot.yml")
  if (hasCode && !firstExisting(root, [".github/pull_request_template.md", ".github/PULL_REQUEST_TEMPLATE.md"])) report.warn("D014", `no pull request template`, ".github/pull_request_template.md")
  const bunfig = read(root, "bunfig.toml")
  const coverageGate = p.get("CI/CD", "Coverage gate") ?? ""
  if (/waived/i.test(coverageGate)) report.info("D015", `coverage gate waived per the profile; the deviation list should carry it`, ".claude/sdlc.md")
  else if (hasCode && !/coverageThreshold|thresholds|check-coverage|--coverage\.lines|lines:\s*\d/.test(bunfig + pkgText + git(root, ["ls-files", "--", "jest.config.*", "*/jest.config.*", "*/*/jest.config.*", "vitest.config.*", "*/vitest.config.*", "*/*/vitest.config.*", "*/bunfig.toml"]).split("\n").filter(Boolean).map((f) => read(root, f)).join("\n"))) {
    report.warn("D015", `no coverageThreshold in the runner's config; the profile says "${(coverageGate || "nothing").replace(/[`*]/g, "").slice(0, 60)}"`, "bunfig.toml")
  }

  // D016 CLAUDE.md SDLC block
  if (!claude) report.error("D016", `no CLAUDE.md`, "CLAUDE.md")
  else {
    const lines = splitLines(claude)
    const secs = sections(lines)
    const sdlc = secs.find((s) => s.level === 2 && /^SDLC\b/.test(s.title))
    if (!sdlc) report.error("D016", `CLAUDE.md has no "## SDLC" block; a session that triggers no skill never learns the profile exists`, "CLAUDE.md")
    else {
      const len = sdlc.end - sdlc.start
      if (len > 30) report.warn("D016", `the SDLC block is ${len} lines; it is a pointer, not a summary (the template is about 20)`, "CLAUDE.md", sdlc.line)
      if (!/Where this repo deviates/i.test(claude)) report.error("D016", `CLAUDE.md has no "Where this repo deviates" list; without it every difference is drift`, "CLAUDE.md", sdlc.line)
      if (!/^@\.claude\/sdlc\.md\s*$/m.test(claude) && !/\.claude\/sdlc\.md/.test(claude)) report.error("D016", `the SDLC block does not name .claude/sdlc.md`, "CLAUDE.md", sdlc.line)
      if (!/^@\.claude\/sdlc\.md\s*$/m.test(claude)) report.info("D016", `CLAUDE.md points at the profile rather than importing it; an @.claude/sdlc.md line keeps the profile in context every session`, "CLAUDE.md", sdlc.line)
    }
  }

  // D017 README audience, D018 CONTRIBUTING
  const readme = read(root, "README.md")
  if (readme) {
    const head = splitLines(readme).slice(0, 40).join("\n")
    if (/^\s*(\$ )?(git clone|(bun|pnpm|npm|yarn) install)(?! +-g| +--global)\b/m.test(head)) report.warn("D017", `README's first screen contains clone-and-install steps; those are CONTRIBUTING's content and the README is for consumers`, "README.md")
  }
  const contributing = read(root, "CONTRIBUTING.md")
  if (hasCode && !contributing) report.warn("D018", `no CONTRIBUTING.md; developers have nowhere to find clone, install and hook steps`, "CONTRIBUTING.md")
  if (contributing) {
    if (!/mise install/.test(contributing) && exists(root, "mise.toml")) report.warn("D018", `CONTRIBUTING.md does not name the \`mise install\` step`, "CONTRIBUTING.md")
    if (committedHooks && !/hook/i.test(contributing)) report.warn("D018", `CONTRIBUTING.md does not say how to install the git hooks`, "CONTRIBUTING.md")
  }

  // D022 the repo's own format hook: lint fixes are a semantic change, and a
  // relative PATH entry resolves against the hook's cwd
  for (const h of (settings.hooks?.PostToolUse ?? []).flatMap((x: any) => x.hooks ?? [])) {
    const c: string = h.command ?? ""
    if (/biome check --write/.test(c)) report.warn("D022", `.claude/settings.json's format hook runs \`biome check --write\`, which applies lint fixes as a side effect of a write; use \`biome format --write\` and leave lint fixes to the pre-commit and CI layers`, ".claude/settings.json")
    if (/PATH="?\.\/node_modules/.test(c)) report.warn("D022", `.claude/settings.json's format hook puts a relative ./node_modules/.bin on PATH; it resolves against the hook's cwd and falls back to a global Biome. Use an absolute path or mise exec`, ".claude/settings.json")
  }

  // D019 emoji outside UI source. A glyph the design specifies for a control
  // is a design decision (style.md), so UI component files and design handoff
  // documents are left to the design review; everything else (docs, workflows,
  // scripts, config, non-UI code) is reported as a note to check.
  const textFiles = git(root, ["ls-files", "--", "*.md", "*.ts", "*.js", "*.json", "*.yml", "*.yaml", "*.sh"]).split("\n").filter(Boolean).filter((f) => !f.includes("node_modules") && !/\.(test|spec)\.[tj]sx?$/.test(f) && !/(^|\/)docs\/design/.test(f))
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2705}\u{274C}]/u
  let emojiHits = 0
  for (const f of textFiles.slice(0, 2000)) {
    const txt = read(root, f)
    if (emoji.test(txt)) {
      emojiHits++
      if (emojiHits <= 5) report.info("D019", `${f} contains emoji; outside a design-specified UI glyph the style guide has none. Check it against the design, or remove it`, f)
    }
  }
  if (emojiHits > 5) report.info("D019", `${emojiHits - 5} more file(s) contain emoji`, root)
  // D020 internal deps not workspace:* in a monorepo
  if (Array.isArray(pkg.workspaces) || pkg.workspaces?.packages) {
    for (const f of git(root, ["ls-files", "--", "*/package.json", "*/*/package.json"]).split("\n").filter(Boolean)) {
      try {
        const sub = JSON.parse(read(root, f))
        const all = { ...(sub.dependencies ?? {}), ...(sub.devDependencies ?? {}) }
        for (const [name, ver] of Object.entries<string>(all)) {
          if (name.startsWith(`@${pkg.name}/`) && !/^workspace:/.test(ver)) report.warn("D020", `${f} depends on ${name}@${ver}; internal packages use workspace:*`, f)
        }
      } catch {}
    }
  }

  // D021 local skills that duplicate shared ones
  const shared = new Set(["project-setup", "decision-log", "repo-review", "card-contract", "feature-definition", "feature-work", "batch-work", "prototype", "prep-commit", "project-board", "design-system", "visual-review"])
  const localSkills = join(root, ".claude", "skills")
  if (existsSync(localSkills)) {
    for (const d of readdirSync(localSkills)) {
      if (!statSync(join(localSkills, d)).isDirectory()) continue
      if (shared.has(d)) report.error("D021", `.claude/skills/${d} duplicates the shared skill of the same name; delete the local copy`, `.claude/skills/${d}`)
      else report.info("D021", `.claude/skills/${d} is a local skill; repo-review pass 3 decides whether it is genuinely local`, `.claude/skills/${d}`)
    }
  }
}

// The findings template, filled from the report. Errors are confirmed
// findings; warnings need a decision; notes are not findings.
export function toFindings(findings: Finding[]): string {
  const out: string[] = []
  let n = 0
  const BLOCKING = new Set(["P017", "D002", "D008", "L008", "D001"])
  for (const f of findings.filter((x) => x.level !== "info")) {
    n++
    const cls = f.level === "error" ? "confirmed" : "needs a decision"
    const sev = f.level === "error" ? (BLOCKING.has(f.code) ? "blocking" : "should-fix") : "nit"
    const dest = f.level === "info" ? "none" : f.code.startsWith("P") ? "profile fix" : f.code.startsWith("L") ? "decision log" : f.code === "D016" || f.code === "D012" ? "CLAUDE.md diff" : "card"
    out.push(`- **F${n}** ${f.message}`)
    out.push(`  - **Method:** ran \`sdlc doctor\` (check ${f.code})`)
    out.push(`  - **Evidence:** ${f.file ?? ""}${f.line ? `:${f.line}` : ""}`)
    out.push(`  - **Class:** ${cls}`)
    out.push(`  - **Severity:** ${sev}`)
    out.push(`  - **Destination:** ${dest}`)
  }
  return out.join("\n")
}
