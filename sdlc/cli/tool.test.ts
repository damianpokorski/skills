import { describe, expect, test } from "bun:test"
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { lintCard } from "./commands/card-lint.ts"
import { checkMessage, classify, renderPlan, shellDollar, shellSingle, wrap } from "./commands/commit.ts"
import { idPrefixOf, lintDecisions } from "./commands/decisions-lint.ts"
import { runDoctor, toFindings } from "./commands/doctor.ts"
import { lintProfile, migrateProfileText } from "./commands/profile-lint.ts"
import { parseArgs } from "./lib/args.ts"
import { GitHubProjects } from "./lib/board.ts"
import { applyConfig } from "./lib/config.ts"
import { loadProfile, parseProfile } from "./lib/profile.ts"
import { Report } from "./lib/report.ts"
import { cardSchema, choices, decisionSchema, matchesChoice, profileSchema, templateSource } from "./lib/template.ts"

// A git hook exports GIT_DIR, GIT_INDEX_FILE and GIT_PREFIX to everything it runs; a test
// that builds its own repository in a temp directory must not inherit them.
const hermetic = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_"))) as Record<string, string>

const fx = (n: string) => readFileSync(join(import.meta.dir, "fixtures", n), "utf8")
const codes = (r: Report, level?: string) => r.findings.filter((f) => !level || f.level === level).map((f) => f.code)

// A throwaway repo root with a profile, so filesystem-aware checks can run.
function repo(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "sdlc-test-"))
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(join(root, p, ".."), { recursive: true })
    writeFileSync(join(root, p), c)
  }
  return root
}

describe("schemas come from the templates", () => {
  test("card schema: required front fields, optional sections, closing sections", () => {
    const s = cardSchema()
    const front = Object.fromEntries(s.front.map((f) => [f.label, f.optional]))
    expect(front.Decisions).toBe(true)
    expect(front.Surface).toBe(false)
    expect(front.Visual).toBe(false)
    const sec = Object.fromEntries(s.sections.map((x) => [x.title, x]))
    expect(sec["Open questions"]!.optional).toBe(true)
    expect(sec["Options considered"]!.optional).toBe(true)
    expect(sec["Out of scope"]!.optional).toBe(false)
    expect(sec["Verified by"]!.closing).toBe(true)
    expect(sec["Why"]!.closing).toBe(false)
  })
  test("decision schema: level 3, em-dash, required fields", () => {
    const s = decisionSchema()
    expect(s.level).toBe(3)
    expect(s.separator).toBe("—")
    const req = s.fields.filter((f) => !f.optional).map((f) => f.label)
    expect(req).toContain("Status")
    expect(req).toContain("Why")
    expect(s.fields.find((f) => f.label === "VERIFY")!.optional).toBe(true)
  })
  test("profile schema marks optional labels", () => {
    const s = profileSchema()
    const cmds = s.labels.get("Commands")!
    expect(cmds.find((l) => l.label === "Install")!.optional).toBe(true)
    expect(cmds.find((l) => l.label === "Check (full)")!.optional).toBe(false)
  })
})

describe("per-repo overrides", () => {
  test("a repo template override changes the card schema and is reported", () => {
    const root = repo({
      ".claude/sdlc.md": fx("profile-valid.md"),
      ".claude/sdlc/templates/card.md": "**Surface:** <where>\n**Visual:** none\n**Data:** none\n**Depends on:** nothing\n**Rollback:** <how>\n\n## Why\n\n<why>\n\n## Acceptance Criteria\n\n- **AC1:** <x>\n",
    })
    expect(templateSource("card.md", root)).toBe("repo")
    const s = cardSchema(root)
    expect(s.front.map((f) => f.label)).toContain("Rollback")
    expect(s.sections.map((x) => x.title)).not.toContain("Out of scope")
    const r = lintCard(fx("card-valid.md"), new Report("t"), { ready: true, root, resolveIds: () => [] })
    expect(codes(r, "error")).toContain("C001") // Rollback now required
    expect(codes(r, "warn")).toContain("C016") // Out of scope is now unknown
  })
  test("a disabled rule becomes a note, and a disable without an ID is a finding", () => {
    const r = new Report("t")
    r.error("C009", "x")
    r.error("C005", "y")
    applyConfig(r, { disable: { C009: "D-4 — colour tokens are tested elsewhere", C005: "because" }, aliases: {} })
    expect(r.findings.find((f) => f.code === "C009")!.level).toBe("info")
    expect(r.findings.find((f) => f.code === "C005")!.level).toBe("error")
    expect(codes(r, "error")).toContain("X001")
  })
  test("repo aliases merge with the built-in ones", () => {
    const root = repo({
      ".claude/sdlc.md": fx("profile-valid.md").replace("**Check (full):**", "**The gate:**"),
      ".claude/sdlc.json": JSON.stringify({ aliases: { Commands: { "The gate": "Check (full)" } } }),
    })
    const p = loadProfile(join(root, ".claude/sdlc.md"))
    expect(p.get("Commands", "Check (full)")).toBe("`mise run check`")
    expect(p.aliasesUsed[0]!.from).toBe("The gate")
  })
  test("a core label cannot be dropped by a template override", () => {
    const root = repo({
      ".claude/sdlc.md": fx("profile-valid.md").replace("- **Commit authority:** read-only\n", ""),
      ".claude/sdlc/templates/profile.md": readFileSync(join(import.meta.dir, "..", "templates", "profile.md"), "utf8").replace("- **Commit authority:** ask-per-item | read-only\n", ""),
    })
    const r = lintProfile(loadProfile(join(root, ".claude/sdlc.md")), new Report("t"), { checkFilesystem: true })
    expect(codes(r, "error")).toContain("P017")
  })
  test("legacy decision logs get notes, strict gets errors", () => {
    const text = "### D-1 — Something\n\nprose only\n"
    const lenient = lintDecisions(text, new Report("t"), { cites: [], legacy: true })
    expect(codes(lenient, "warn").filter((c) => c === "L006")).toEqual([])
    expect(codes(lenient, "info")).toContain("L006")
    const strict = lintDecisions(text, new Report("t"), { cites: [], strict: true })
    expect(codes(strict, "error")).toContain("L006")
  })
})

describe("profile migrate", () => {
  test("renames aliases and adds missing fields in place", () => {
    const text = fx("profile-valid.md")
      .replace("- **Check (full):** `mise run check`\n- **Check (fast):** `bun run check-types && biome ci .`\n", "- **Check (the gate):** `mise run check`\n")
      .replace("- **Lint:** `bun run lint`\n", "")
    const p = parseProfile(text)
    const { result, changes } = migrateProfileText(text, p)
    expect(result).toContain("**Check (full):** `mise run check`")
    expect(result).toMatch(/- \*\*Lint:\*\* <fill in:/)
    expect(changes.length).toBe(2)
    const after = lintProfile(parseProfile(result), new Report("t"), { checkFilesystem: false })
    expect(codes(after, "error").filter((c) => c !== "P007")).toEqual([]) // only the new placeholder remains
  })
})

describe("commit", () => {
  test("classification under both presets", () => {
    expect(classify("feat(api): add x").release).toBe("minor")
    expect(classify("fix: y").release).toBe("patch")
    expect(classify("chore: z").release).toBe("none")
    const bang = classify("feat!: drop v1")
    expect(bang.release).toBe("major")
    expect(bang.releaseUnderAngular).toBe("none")
    const footer = classify("feat: x\n\nBREAKING CHANGE: y")
    expect(footer.releaseUnderAngular).toBe("major")
    const hyphen = classify("feat: x\n\nBREAKING-CHANGE: y")
    expect(hyphen.release).toBe("major")
    expect(hyphen.releaseUnderAngular).toBe("minor")
  })
  test("message rules", () => {
    const r = new Report("t")
    checkMessage("security(deck): Harden input.", r, undefined, false)
    const e = codes(r, "error")
    expect(e).toContain("M001")
    expect(e).toContain("M002") // trailing full stop
    expect(codes(r, "warn")).toContain("M002") // sentence case, commitlint decides
    const r2 = new Report("t")
    checkMessage("feat!: thing", r2, repo({ ".releaserc.json": '{"preset":"angular"}' }), false)
    expect(codes(r2, "error")).toContain("M005")
    const r3 = new Report("t")
    checkMessage("feat!: thing", r3, repo({ ".releaserc.json": '{"preset":"conventionalcommits"}' }), false)
    expect(codes(r3, "error")).toEqual([])
  })
  test("zsh quoting", () => {
    expect(shellSingle("the board's cards")).toBe(`'the board'\\''s cards'`)
    expect(shellDollar(["a 'b'", "c\\d"])).toBe(`$'a \\'b\\'\\nc\\\\d'`)
    expect(wrap("word ".repeat(30).trim(), 20).every((l) => l.length <= 20)).toBe(true)
    const cmd = renderPlan([{ paths: ["src/a.ts", "it's.ts"], subject: "refactor(proc): collect output", body: ["- one run()", "- `$HOME` stays literal"] }])
    expect(cmd).toContain(`git add -- 'src/a.ts' 'it'\\''s.ts' && git commit -m 'refactor(proc): collect output' -m $'- one run()\\n- \`$HOME\` stays literal'`)
    expect(cmd.endsWith("git log --oneline -3")).toBe(true)
    expect(cmd).not.toContain('"')
  })
})

describe("board provider", () => {
  const coords = { owner: "someone", ownerType: "user" as const, number: 3 }
  const responder = (handler: (q: string, v: any) => { status?: number; body: any }) => async (_u: string, init: any) => {
    const { query, variables } = JSON.parse(init.body)
    const r = handler(query, variables)
    return { status: r.status ?? 200, text: async () => (typeof r.body === "string" ? r.body : JSON.stringify(r.body)) }
  }
  test("HTTP 200 with errors, 401, and null data all throw", async () => {
    const b1 = new GitHubProjects(coords, "t", responder(() => ({ body: { errors: [{ type: "NOT_FOUND", message: "nope" }] } })))
    await expect(b1.project()).rejects.toThrow(/GraphQL errors: nope/)
    const b2 = new GitHubProjects(coords, "t", responder(() => ({ status: 401, body: { message: "Bad credentials" } })))
    await expect(b2.project()).rejects.toThrow(/HTTP 401/)
    const b3 = new GitHubProjects(coords, "t", responder(() => ({ body: { data: { user: { projectV2: null } } } })))
    await expect(b3.project()).rejects.toThrow(/wrong owner type/)
  })
  test("create, set status by name, body round-trip", async () => {
    const calls: string[] = []
    const b = new GitHubProjects(
      coords,
      "t",
      responder((q, v) => {
        calls.push(q.split("{")[0]!.trim())
        if (/projectV2\(number/.test(q)) return { body: { data: { user: { projectV2: { id: "PVT_1" } } } } }
        if (/fields\(first/.test(q)) return { body: { data: { node: { fields: { nodes: [{ id: "PVTSSF_1", name: "Status", dataType: "SINGLE_SELECT", options: [{ id: "o1", name: "Backlog" }, { id: "o2", name: "Done" }] }] } } } } }
        if (/addProjectV2DraftIssue/.test(q)) return { body: { data: { addProjectV2DraftIssue: { projectItem: { id: "PVTI_9" } } } } }
        if (/updateProjectV2ItemFieldValue/.test(q)) {
          expect(v.o).toBe("o2")
          return { body: { data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: v.i } } } } }
        }
        if (/DraftIssue \{ title body/.test(q)) return { body: { data: { node: { title: "T", body: "exact bytes" } } } }
        return { body: { data: {} } }
      }),
    )
    const { itemId } = await b.createDraft("T", "body")
    expect(itemId).toBe("PVTI_9")
    await b.setSingleSelect(itemId, "Status", "Done")
    expect((await b.getDraft("DI_1")).body).toBe("exact bytes")
    await expect(b.setSingleSelect(itemId, "Status", "Nope")).rejects.toThrow(/not an option/)
  })
})

describe("vocabularies and prefixes come from the templates and the profile", () => {
  test("choices() reads a | b | c placeholders", () => {
    expect(choices("none | <structures that change> — additive | structural | breaking")).toEqual(["none", "additive", "structural", "breaking"])
    expect(choices("decided | deviation | gap | superseded by D-<m> | amended <YYYY-MM-DD>")).toEqual(["decided", "deviation", "gap", "superseded by d-", "amended"])
    expect(choices("<the whole gate>")).toBeUndefined()
    expect(matchesChoice("waived; shape tests", ["80% per-file floor via x", "80% aggregate computed from lcov", "waived"])).toBe(true)
    expect(matchesChoice("AA, plus 2.4.13", ["aa", "aa plus named aaa criteria", "n/a"])).toBe(true)
    expect(matchesChoice("sometimes", ["ask-per-item", "read-only"])).toBe(false)
  })
  test("a card template override adds a Visual class", () => {
    const root = repo({
      ".claude/sdlc.md": fx("profile-valid.md"),
      ".claude/sdlc/templates/card.md": readFileSync(join(import.meta.dir, "..", "templates", "card.md"), "utf8").replace("new target tier", "new target tier | new icon"),
    })
    const r = lintCard(fx("card-valid.md").replace("**Visual:** new states", "**Visual:** new icon"), new Report("t"), { ready: false, root })
    expect(codes(r, "error")).not.toContain("C003")
  })
  test("decision statuses follow the template; legacy and strict change the level", () => {
    const root = repo({
      ".claude/sdlc.md": fx("profile-valid.md"),
      ".claude/sdlc/templates/decision-entry.md": "## ADR-<n>: <title>\n\n- **Status:** accepted | superseded by ADR-<m> | deprecated\n- **Context:** <why>\n- **Decision:** <what>\n- **Consequences:** <what follows>\n",
    })
    const text = "# Log\n\n## ADR-1: Use YAML\n\n- **Status:** accepted\n- **Context:** x\n- **Decision:** y\n- **Consequences:** z\n"
    const r = lintDecisions(text, new Report("t"), { cites: [{ file: "CLAUDE.md", text: "### Where this repo deviates\n\n- **x** — y. ADR-1\n- **z** — w. ADR-9\n" }], schema: decisionSchema(root), idPrefix: idPrefixOf("ADR-N") })
    expect(codes(r, "error")).not.toContain("L006")
    expect(codes(r, "error")).toContain("L008") // ADR-9 dangling
    expect(idPrefixOf("`D-N`")).toBe("D")
    expect(idPrefixOf("DEC-001")).toBe("DEC")
  })
  test("a log without Status lines is treated as legacy with one summary", () => {
    const text = "### D-1 — A\n\nprose\n\n### D-2 — B\n\nprose\n"
    const r = lintDecisions(text, new Report("t"), { cites: [] })
    expect(codes(r, "warn")).toContain("L000")
    expect(codes(r, "warn").filter((c) => c === "L006")).toEqual([])
  })
})

describe("args booleans", () => {
  test("flags that take no value do not swallow the positional", () => {
    const a = parseArgs(["--reset", "plan.json", "--no-commitlint", "--dry-run", "--yes", "--keep"])
    expect(a.positional).toEqual(["plan.json"])
    expect(a.flags.reset).toBe(true)
    expect(a.flags["no-commitlint"]).toBe(true)
  })
})

describe("gate", () => {
  test("runs in a linked worktree and reuses the record for an identical command", () => {
    const root = repo({ ".claude/sdlc.md": fx("profile-valid.md").replace("- **Check (full):** `mise run check`", "- **Check (full):** `true`").replace("- **Check (fast):** `bun run check-types && biome ci .`", "- **Check (fast):** same"), "README.md": "x\n" })
    const g = (a: string[], cwd = root) => Bun.spawnSync(["git", ...a], { cwd, env: hermetic })
    g(["init", "-q"]); g(["-c", "user.email=t@t", "-c", "user.name=t", "add", "-A"]); g(["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "init"])
    const wt = join(root, "..", `${root.split("/").pop()}-wt`)
    g(["worktree", "add", "--detach", "-q", wt, "HEAD"])
    const sdlc = join(import.meta.dir, "..", "bin", "sdlc")
    const r1 = Bun.spawnSync([process.execPath, sdlc, "gate"], { cwd: wt, env: hermetic })
    expect(r1.exitCode).toBe(0)
    expect(r1.stdout.toString()).toContain("PASS")
    const r2 = Bun.spawnSync([process.execPath, sdlc, "gate", "--fast"], { cwd: wt, env: hermetic })
    expect(r2.stdout.toString()).toContain("recorded result: PASS")
  })
})

describe("doctor", () => {
  test("finds the usual gaps in a bare repo", () => {
    const root = repo({
      ".claude/sdlc.md": fx("profile-valid.md"),
      "docs/decisions.md": fx("decisions-good.md"),
      "package.json": JSON.stringify({ scripts: { lint: "eslint .", fmt: "prettier -w ." } }),
      "src/index.ts": "",
      "CLAUDE.md": "# x\n\nno block here\n",
      "TODO.md": "- [ ] a\n- [ ] b\n- [ ] c\n",
      ".github/workflows/ci.yml": "jobs:\n  x:\n    steps:\n      - uses: actions/checkout@v4\n",
    })
    // git init so tracked() works
    Bun.spawnSync(["git", "init", "-q"], { cwd: root, env: hermetic })
    Bun.spawnSync(["git", "add", "-A"], { cwd: root, env: hermetic })
    const r = new Report("t")
    runDoctor(root, r)
    const e = codes(r, "error")
    expect(e).toContain("D003") // eslint, prettier
    expect(e).toContain("D004") // no biome.json
    expect(e).toContain("D010") // TODO.md
    expect(e).toContain("D016") // no SDLC block
    const w = codes(r, "warn")
    expect(w).toContain("D012") // unpinned action, no permissions
    expect(toFindings(r.findings)).toContain("**Class:** confirmed")
  })
})
