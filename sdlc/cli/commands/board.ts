import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { type Args, bool, str } from "../lib/args.ts"
import { type BoardProvider, GitHubProjects, NoBoard } from "../lib/board.ts"
import { boardCoords, findProfile, loadProfile } from "../lib/profile.ts"

const USAGE = `sdlc board <verb>
  fields                              the board's fields and their real option names
  items [--status <name>] [--grep <regex>] [--json]
                                      cards with item id, draft id, status, title; --grep also searches bodies
  create --title <t> --body <file> [--status <name>]
  set-status --item <PVTI_> --status <name>
  set --item <PVTI_> --field <name> --value <option>
  body get --draft <DI_> | --item <PVTI_> [--out <file>]
  body put --draft <DI_> --body <file> | --append <file>
  delete --item <PVTI_> --yes
  bulk <cards.json> [--results created.tsv] [--sleep-ms 750]

The token is GH_PROJECTS_TOKEN (or GITHUB_TOKEN) with the project scope.
Owner, owner type and project number come from the profile's Board section.`

export async function board(args: Args): Promise<number> {
  const [verb, sub] = args.positional
  if (!verb || verb === "help") {
    console.log(USAGE)
    return verb ? 0 : 2
  }
  const provider = await providerFromProfile(str(args, "profile"))
  switch (verb) {
    case "fields": {
      const fs = await provider.fields()
      if (bool(args, "json")) console.log(JSON.stringify(fs, null, 2))
      else for (const f of fs) console.log(`${f.name}\t${f.dataType}\t${f.options?.map((o) => o.name).join(", ") ?? "-"}`)
      return 0
    }
    case "items": {
      let items = await provider.items()
      const status = str(args, "status")
      if (status) items = items.filter((i) => (i.status ?? "").toLowerCase() === status.toLowerCase())
      // --grep reads every draft body and keeps cards whose title, Surface
      // field or body matches: a subject is often only in the body.
      const pattern = str(args, "grep")
      if (pattern) {
        const re = new RegExp(pattern, "i")
        const kept = []
        for (const i of items) {
          if (re.test(i.title)) {
            kept.push(i)
            continue
          }
          if (!i.draftId) continue
          const { body } = await provider.getDraft(i.draftId)
          if (re.test(body)) kept.push({ ...i, matched: (body.match(/\*\*Surface:\*\*\s*(.*)/)?.[1] ?? "body").trim() })
        }
        items = kept
      }
      if (bool(args, "json")) console.log(JSON.stringify(items, null, 2))
      else for (const i of items) console.log(`${i.itemId}\t${i.draftId ?? "-"}\t${i.status ?? "NO STATUS"}\t${i.title}${"matched" in i ? `\t(matched: ${(i as any).matched})` : ""}`)
      return 0
    }
    case "create": {
      const title = str(args, "title")
      const bodyFile = str(args, "body")
      if (!title || !bodyFile) throw new Error("create needs --title and --body <file>")
      const body = readFileSync(bodyFile, "utf8")
      const { itemId } = await provider.createDraft(title, body)
      const status = str(args, "status")
      if (status && itemId !== "none") await provider.setSingleSelect(itemId, "Status", status)
      console.log(itemId)
      if (!status && provider.name === "github-projects") console.error("note: a fresh card has no Status and sits in the No Status lane until one is set")
      return 0
    }
    case "set-status":
    case "set": {
      const item = str(args, "item")
      const field = verb === "set-status" ? "Status" : str(args, "field")
      const value = verb === "set-status" ? str(args, "status") : str(args, "value")
      if (!item || !field || !value) throw new Error(`${verb} needs --item and a value`)
      await provider.setSingleSelect(item, field, value)
      console.log(`${item}: ${field} = ${value}`)
      return 0
    }
    case "body": {
      if (sub === "get") {
        let draft = str(args, "draft")
        if (!draft && str(args, "item")) draft = (await provider.items()).find((i) => i.itemId === str(args, "item"))?.draftId
        if (!draft) throw new Error("body get needs --draft <DI_> or --item <PVTI_>")
        const { body } = await provider.getDraft(draft)
        const out = str(args, "out")
        if (out) writeFileSync(out, body) // exact bytes: no trailing newline is added
        else process.stdout.write(body)
        return 0
      }
      if (sub === "put") {
        const draft = str(args, "draft")
        if (!draft) throw new Error("body put needs --draft <DI_>")
        let body: string
        if (str(args, "append")) {
          const cur = (await provider.getDraft(draft)).body
          body = `${cur.replace(/\s+$/, "")}\n\n${readFileSync(str(args, "append")!, "utf8").replace(/\s+$/, "")}\n`
        } else {
          const f = str(args, "body")
          if (!f) throw new Error("body put needs --body <file> or --append <file>")
          body = readFileSync(f, "utf8")
        }
        await provider.updateDraft(draft, { body, title: str(args, "title") })
        console.log(`${draft}: body updated (${body.length} bytes)`)
        return 0
      }
      throw new Error("body get | body put")
    }
    case "delete": {
      const item = str(args, "item")
      if (!item) throw new Error("delete needs --item")
      if (!bool(args, "yes")) throw new Error("deleting a card is not reversible and the body is often the only copy of the reasoning; pass --yes after the owner agreed")
      await provider.deleteItem(item)
      console.log(`${item}: deleted`)
      return 0
    }
    case "bulk":
      return bulk(provider, sub, args)
  }
  console.error(USAGE)
  return 2
}

export async function providerFromProfile(profilePath?: string): Promise<BoardProvider> {
  const path = profilePath ?? findProfile()
  if (!path) throw new Error("no .claude/sdlc.md found; the board's coordinates live there")
  const p = loadProfile(path)
  const providerRaw = (p.get("Board", "Provider") ?? "").replace(/`/g, "").trim()
  const providerName = providerRaw.toLowerCase()
  const coords = boardCoords(p)
  if (providerName === "none" || (!providerName && !coords)) return new NoBoard()
  if (providerName.startsWith("custom:")) {
    // A repo-controlled module, executed with the same trust as a mise task or
    // a hook. Its default export is a class whose constructor receives the
    // parsed Profile and which implements BoardProvider (sdlc/cli/lib/board.ts).
    const mod = await import(pathToFileURL(resolve(p.root, providerRaw.slice(7).trim())).href)
    return new mod.default(p)
  }
  if (!coords) throw new Error("the profile's Board section has no usable Owner and Project number")
  const token = process.env.GH_PROJECTS_TOKEN ?? process.env.GITHUB_TOKEN
  if (!token) throw new Error("GH_PROJECTS_TOKEN is not set (a PAT with the project scope, read and write)")
  return new GitHubProjects(coords, token)
}

// Re-runnable: skips titles already in the results file, appends each new id
// as it is created, stops at the first failure so nothing is duplicated.
async function bulk(provider: BoardProvider, file: string | undefined, args: Args): Promise<number> {
  if (!file) throw new Error("bulk needs <cards.json>: [{\"title\":..., \"bodyFile\":..., \"status\":...}]")
  const cards: { title: string; bodyFile: string; status?: string }[] = JSON.parse(readFileSync(file, "utf8"))
  const results = str(args, "results") ?? "created.tsv"
  const sleepMs = Number(str(args, "sleep-ms") ?? 750)
  const done = new Set(existsSync(results) ? readFileSync(results, "utf8").split("\n").filter(Boolean).map((l) => l.split("\t")[0]) : [])
  let created = 0
  for (const c of cards) {
    if (done.has(c.title)) continue
    const body = readFileSync(c.bodyFile, "utf8")
    const { itemId } = await provider.createDraft(c.title, body)
    appendFileSync(results, `${c.title}\t${itemId}\n`)
    created++
    if (c.status && itemId !== "none") await provider.setSingleSelect(itemId, "Status", c.status)
    console.log(`${itemId}\t${c.title}`)
    await new Promise((r) => setTimeout(r, sleepMs)) // 80 creations/minute is the secondary limit
  }
  console.log(`bulk: ${created} created, ${done.size} skipped as already present; results in ${results}. Verify through a different path: \`sdlc board items\``)
  return 0
}
