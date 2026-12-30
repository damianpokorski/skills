// The render matrix visual-review looks at, as one Playwright spec to copy into
// a project's e2e directory. It renders every route at every declared target,
// in both themes, with reduced motion and forced colours, captures a frame at
// the first focus stop, and writes a contact sheet. The looking stays human;
// the rendering is this file. Adjust ROUTES, TARGETS and the theme hook to the
// project; the profile's Render command then points at `playwright test
// visual-matrix.spec.ts` and the contact sheet is what the pass opens.
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "@playwright/test"

const OUT = "visual-matrix"
const ROUTES = ["/"] // every screen the card touches
// From the profile's Targets section; see references/targets.md for the tiers.
const TARGETS: Record<string, { width: number; height: number }> = {
  compact: { width: 320, height: 568 },
  phone: { width: 390, height: 844 },
  desktop: { width: 1440, height: 900 },
}
const THEMES = ["light", "dark"] as const
const MEDIA = [
  { name: "default", options: {} },
  { name: "reduced-motion", options: { reducedMotion: "reduce" as const } },
  { name: "forced-colors", options: { forcedColors: "active" as const } },
]

// One worker: the contact sheet is assembled from module state in afterAll,
// which a parallel run would split per worker.
test.describe.configure({ mode: "serial" })

// Where the theme is a class or attribute rather than a media query, set it
// here (for example document.documentElement.dataset.theme = theme).
async function applyTheme(page: import("@playwright/test").Page, theme: string) {
  await page.emulateMedia({ colorScheme: theme as "light" | "dark" })
}

const frames: { file: string; label: string }[] = []

for (const route of ROUTES) {
  for (const [tier, size] of Object.entries(TARGETS)) {
    for (const theme of THEMES) {
      for (const media of MEDIA) {
        const label = `${route} · ${tier} · ${theme} · ${media.name}`
        test(label, async ({ page }) => {
          await page.setViewportSize(size)
          await page.emulateMedia(media.options)
          await applyTheme(page, theme)
          await page.goto(route)
          await page.waitForLoadState("networkidle")
          mkdirSync(OUT, { recursive: true })
          const base = `${OUT}/${route.replace(/\W+/g, "_") || "root"}-${tier}-${theme}-${media.name}`
          await page.screenshot({ path: `${base}.png`, fullPage: true })
          frames.push({ file: `${base}.png`.slice(OUT.length + 1), label })
          // The operate pass's first half: where does focus land, and is it visible?
          await page.keyboard.press("Tab")
          await page.screenshot({ path: `${base}-focus1.png` })
          frames.push({ file: `${base}-focus1.png`.slice(OUT.length + 1), label: `${label} · first focus stop` })
          // No horizontal scrolling at the compact tier is 1.4.10 Reflow.
          if (tier === "compact") {
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
            if (overflow) throw new Error(`horizontal overflow at 320px on ${route} (${theme}, ${media.name}): fails 1.4.10`)
          }
        })
      }
    }
  }
}

test.afterAll(() => {
  const html = `<!doctype html><meta charset="utf-8"><title>visual matrix</title>
<style>body{font:14px system-ui;margin:16px;background:#111;color:#eee}figure{display:inline-block;margin:8px;vertical-align:top}img{max-width:360px;border:1px solid #444;background:#fff}figcaption{max-width:360px}</style>
<h1>visual matrix</h1><p>Review at 1.0; zoom only to inspect a detail already found.</p>
${frames.map((f) => `<figure><a href="${f.file}"><img src="${f.file}" loading="lazy"></a><figcaption>${f.label}</figcaption></figure>`).join("\n")}`
  mkdirSync(OUT, { recursive: true })
  writeFileSync(join(OUT, "index.html"), html)
})
