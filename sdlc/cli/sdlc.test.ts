import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { lintCard } from "./commands/card-lint.ts"
import { lintDecisions, parseEntries } from "./commands/decisions-lint.ts"
import { lintProfileText } from "./commands/profile-lint.ts"
import { parseArgs } from "./lib/args.ts"
import { parseProfile } from "./lib/profile.ts"
import { Report } from "./lib/report.ts"
import { profileSchema, readTemplate } from "./lib/template.ts"

const fx = (n: string) => readFileSync(join(import.meta.dir, "fixtures", n), "utf8")
const codes = (r: Report, level?: string) => r.findings.filter((f) => !level || f.level === level).map((f) => f.code)

describe("args", () => {
  test("flags, values, repeatable, positionals", () => {
    const a = parseArgs(["file.md", "--ready", "--title", "x y", "--cite", "a", "--cite=b", "--json"])
    expect(a.positional).toEqual(["file.md"])
    expect(a.flags.ready).toBe(true)
    expect(a.flags.title).toBe("x y")
    expect(a.flags.cite).toEqual(["a", "b"])
    expect(a.flags.json).toBe(true)
  })
})

describe("profile template is the schema", () => {
  test("has the contract headings and labels", () => {
    const s = profileSchema()
    expect(s.headings).toContain("Commands")
    expect(s.headings).toContain("Decision log")
    const labels = (h: string) => s.labels.get(h)!.map((l) => l.label)
    expect(labels("Commands")).toContain("Check (full)")
    expect(labels("Commands")).toContain("Check (fast)")
    expect(labels("Accessibility")).toContain("Font scaling cap")
    expect(s.headings.length).toBeGreaterThanOrEqual(11)
  })
})

describe("profile lint", () => {
  test("a filled profile passes with no errors", () => {
    const r = lintProfileText(fx("profile-valid.md"))
    expect(codes(r, "error")).toEqual([])
  })
  test("an older profile with Check (the gate) is read through the alias", () => {
    const text = fx("profile-valid.md")
      .replace("- **Check (full):** `mise run check`\n- **Check (fast):** `bun run check-types && biome ci .`\n", "- **Check (the gate):** `mise run check`\n")
      .replace("**Font scaling cap:**", "**Font scaling:**")
    const r = lintProfileText(text)
    expect(codes(r, "error")).toEqual([])
    expect(codes(r, "warn").filter((c) => c === "P005").length).toBe(2)
    expect(codes(r, "info")).toContain("P006")
    const p = parseProfile(text)
    expect(p.get("Commands", "Check (full)")).toBe("`mise run check`")
  })
  test("missing heading, missing field, placeholder, bad vocabulary", () => {
    const text = fx("profile-valid.md")
      .replace("## Targets\n\n- **Tiers:** n/a\n- **Reference viewports:** n/a\n- **Partial parity:** none\n- **Custom device:** none\n\n", "")
      .replace("- **Lint:** `bun run lint`\n", "")
      .replace("- **Scale:** solo", "- **Scale:** <solo | small-team>")
      .replace("- **Commit authority:** read-only", "- **Commit authority:** sometimes")
    const r = lintProfileText(text)
    const e = codes(r, "error")
    expect(e).toContain("P001")
    expect(e).toContain("P003")
    expect(e).toContain("P007")
    expect(e).toContain("P008")
  })
  test("the template itself has only placeholder findings", () => {
    const r = lintProfileText(readTemplate("profile.md"))
    const nonPlaceholder = r.findings.filter((f) => f.level === "error" && f.code !== "P007" && f.code !== "P008" && f.code !== "P010")
    expect(nonPlaceholder).toEqual([])
  })
})

describe("card lint", () => {
  test("a ready card passes", () => {
    const r = lintCard(fx("card-valid.md"), new Report("t"), { ready: true, resolveIds: () => [] })
    expect(codes(r, "error")).toEqual([])
  })
  test("a bad card fails on every rule it breaks", () => {
    const r = lintCard(fx("card-bad.md"), new Report("t"), { ready: true, resolveIds: (ids) => ids })
    const e = codes(r, "error")
    expect(e).toContain("C002") // combined Surface
    expect(e.filter((c) => c === "C005").length).toBeGreaterThanOrEqual(2) // numbering + unnumbered item
    expect(e).toContain("C006") // TBD
    expect(e).toContain("C007") // open question
    expect(e).toContain("C004") // data class missing
    expect(codes(r, "warn")).toContain("C009") // visual without measurable AC
    expect(e).toContain("C012") // no out of scope
    expect(e).toContain("C013") // D-99 unresolved
    expect(codes(r, "warn")).toContain("C011") // long title
    expect(codes(r, "warn")).toContain("C014") // task-shaped AC
    expect(codes(r, "warn")).toContain("C015") // options label
  })
  test("C002 is a warning outside ready mode and the split value is used", () => {
    const r = lintCard(fx("card-bad.md"), new Report("t"), { ready: false })
    expect(r.findings.find((f) => f.code === "C002")?.level).toBe("warn")
  })
  test("trivial card: no criteria required, criteria forbidden", () => {
    const ok = lintCard("# [Trivial] Fix the label\n\n**Surface:** settings\n**Visual:** none\n\nOne sentence.\n", new Report("t"), { ready: true })
    expect(codes(ok, "error")).toEqual([])
    const bad = lintCard("# [Trivial] Fix the label\n\n**Surface:** settings\n**Visual:** none\n\n## Acceptance Criteria\n\n- **AC1:** Label reads Save.\n", new Report("t"), { ready: true })
    expect(codes(bad, "error")).toContain("C010")
  })
  test("structural data without a migration criterion fails", () => {
    const text = fx("card-valid.md").replace("— additive", "— structural")
    const r = lintCard(text, new Report("t"), { ready: true, resolveIds: () => [] })
    expect(codes(r, "error")).toContain("C008")
  })
  test("the card template has the required shape", () => {
    const r = lintCard(readTemplate("card.md"), new Report("t"), { ready: false })
    expect(codes(r, "error").filter((c) => c !== "C006")).toEqual([])
  })
})

describe("decisions lint", () => {
  test("parses entries of either heading shape", () => {
    const es = parseEntries(fx("decisions-bad.md"))
    expect(es.map((e) => e.id)).toEqual(["D-1", "D-1", "D-3", "D-4"])
  })
  test("a good log with a deviation list passes", () => {
    const r = lintDecisions(fx("decisions-good.md"), new Report("t"), { cites: [{ file: "CLAUDE.md", text: fx("CLAUDE-dev.md").replace("- **Something nobody recorded** — no entry. D-9\n", "") }], verify: true })
    expect(codes(r, "error")).toEqual([])
    expect(codes(r, "info")).toContain("L012")
  })
  test("dangling deviation id is an error, duplicate id, gap without revisit, bad supersede", () => {
    const r = lintDecisions(fx("decisions-bad.md"), new Report("t"), { cites: [{ file: "CLAUDE.md", text: fx("CLAUDE-dev.md") }] })
    const e = codes(r, "error")
    expect(e).toContain("L002")
    expect(e).toContain("L006")
    expect(e).toContain("L007")
    expect(e).toContain("L008")
    expect(codes(r, "warn")).toContain("L011")
    expect(codes(r, "warn")).toContain("L004")
  })
  test("the decision template is one well-formed entry", () => {
    const es = parseEntries(readTemplate("decision-entry.md").replace("D-<n>", "D-1"))
    expect(es.length).toBe(1)
    expect(es[0]!.fields.has("why")).toBe(true)
    expect(es[0]!.fields.has("status")).toBe(true)
  })
})
