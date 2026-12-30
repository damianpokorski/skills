// The board behind the skills, as an interface. Today one provider talks to
// GitHub Projects v2 over GraphQL and one stands in when the profile says
// `Project number: none`. A repo on another tracker adds a provider here (or
// names a `custom:<path>` module) and the skills speak the same verbs.
import type { BoardCoords } from "./profile.ts"

export interface BoardField {
  id: string
  name: string
  dataType: string
  options?: { id: string; name: string }[]
}

export interface BoardItem {
  itemId: string // PVTI_ on GitHub
  draftId?: string // DI_ on GitHub; the body lives here
  title: string
  status?: string
}

export interface BoardProvider {
  readonly name: string
  fields(): Promise<BoardField[]>
  items(): Promise<BoardItem[]>
  createDraft(title: string, body: string): Promise<{ itemId: string }>
  setSingleSelect(itemId: string, field: string, option: string): Promise<void>
  getDraft(draftId: string): Promise<{ title: string; body: string }>
  updateDraft(draftId: string, patch: { title?: string; body?: string }): Promise<void>
  deleteItem(itemId: string): Promise<void>
}

export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ status: number; text(): Promise<string> }>

// A failed GraphQL call returns HTTP 200; a bad token or a secondary rate
// limit returns a body with no `errors` key. So three checks, every call:
// the status, `.errors`, and a non-null `.data`.
export class GitHubProjects implements BoardProvider {
  readonly name = "github-projects"
  private projectId?: string
  constructor(
    private readonly coords: BoardCoords,
    private readonly token: string,
    private readonly fetchImpl: FetchLike = (u, i) => fetch(u, i) as any,
    private readonly endpoint = "https://api.github.com/graphql",
  ) {}

  async gql<T = any>(query: string, variables: Record<string, unknown>): Promise<T> {
    const res = await this.fetchImpl(this.endpoint, {
      method: "POST",
      headers: { Authorization: `bearer ${this.token}`, "Content-Type": "application/json", "User-Agent": "sdlc" },
      body: JSON.stringify({ query, variables }),
    })
    const text = await res.text()
    if (res.status !== 200) throw new Error(`GraphQL HTTP ${res.status}: ${text.slice(0, 300)}`)
    let json: any
    try {
      json = JSON.parse(text)
    } catch {
      throw new Error(`GraphQL returned a non-JSON body: ${text.slice(0, 300)}`)
    }
    if (json.errors) throw new Error(`GraphQL errors: ${json.errors.map((e: any) => e.message ?? e.type).join("; ")}`)
    if (!json.data) throw new Error(`GraphQL returned no data: ${text.slice(0, 300)}`)
    return json.data as T
  }

  async project(): Promise<string> {
    if (this.projectId) return this.projectId
    const rootField = this.coords.ownerType === "org" ? "organization" : "user"
    const d = await this.gql(`query($login:String!,$number:Int!){ ${rootField}(login:$login){ projectV2(number:$number){ id } } }`, { login: this.coords.owner, number: this.coords.number })
    const id = d?.[rootField]?.projectV2?.id
    if (!id) throw new Error(`no project #${this.coords.number} for ${rootField} ${this.coords.owner}; querying the wrong owner type returns null rather than an error`)
    this.projectId = id
    return id
  }

  async fields(): Promise<BoardField[]> {
    const id = await this.project()
    const d = await this.gql(
      `query($id:ID!){ node(id:$id){ ... on ProjectV2 { fields(first:50){ nodes { ... on ProjectV2FieldCommon { id name dataType } ... on ProjectV2SingleSelectField { options { id name } } } } } } }`,
      { id },
    )
    return (d.node.fields.nodes as any[]).filter((n) => n?.name).map((n) => ({ id: n.id, name: n.name, dataType: n.dataType, options: n.options }))
  }

  async items(): Promise<BoardItem[]> {
    const id = await this.project()
    const out: BoardItem[] = []
    let after: string | null = null
    for (;;) {
      const d: any = await this.gql(
        `query($id:ID!,$after:String){ node(id:$id){ ... on ProjectV2 { items(first:100, after:$after){ pageInfo{ hasNextPage endCursor } nodes { id content { ... on DraftIssue { id title } ... on Issue { title } ... on PullRequest { title } } fieldValueByName(name:"Status"){ ... on ProjectV2ItemFieldSingleSelectValue { name } } } } } } }`,
        { id, after },
      )
      const page = d.node.items
      for (const n of page.nodes) out.push({ itemId: n.id, draftId: n.content?.id?.startsWith("DI_") ? n.content.id : undefined, title: n.content?.title ?? "", status: n.fieldValueByName?.name })
      if (!page.pageInfo.hasNextPage) break
      after = page.pageInfo.endCursor
    }
    return out
  }

  async createDraft(title: string, body: string) {
    const id = await this.project()
    const d = await this.gql(`mutation($p:ID!,$t:String!,$b:String!){ addProjectV2DraftIssue(input:{projectId:$p,title:$t,body:$b}){ projectItem { id } } }`, { p: id, t: title, b: body })
    const itemId = d.addProjectV2DraftIssue?.projectItem?.id
    if (!itemId) throw new Error("create returned no item id")
    return { itemId }
  }

  async setSingleSelect(itemId: string, field: string, option: string) {
    const id = await this.project()
    const f = (await this.fields()).find((x) => x.name.toLowerCase() === field.toLowerCase())
    if (!f) throw new Error(`no field named "${field}" on the board; run \`sdlc board fields\``)
    const o = f.options?.find((x) => x.name.toLowerCase() === option.toLowerCase())
    if (!o) throw new Error(`"${option}" is not an option of ${field}; the board has: ${f.options?.map((x) => x.name).join(", ")}`)
    await this.gql(`mutation($p:ID!,$i:ID!,$f:ID!,$o:String!){ updateProjectV2ItemFieldValue(input:{projectId:$p,itemId:$i,fieldId:$f,value:{singleSelectOptionId:$o}}){ projectV2Item { id } } }`, { p: id, i: itemId, f: f.id, o: o.id })
  }

  async getDraft(draftId: string) {
    const d = await this.gql(`query($id:ID!){ node(id:$id){ ... on DraftIssue { title body } } }`, { id: draftId })
    if (!d.node) throw new Error(`no draft ${draftId}; a PVTI_ item id is not a DI_ draft id`)
    return { title: d.node.title as string, body: d.node.body as string }
  }

  async updateDraft(draftId: string, patch: { title?: string; body?: string }) {
    // Only the keys being changed are sent; a null title would be a change.
    const sets = [patch.title !== undefined ? "title:$t" : "", patch.body !== undefined ? "body:$b" : ""].filter(Boolean).join(",")
    const vars: Record<string, unknown> = { id: draftId }
    if (patch.title !== undefined) vars.t = patch.title
    if (patch.body !== undefined) vars.b = patch.body
    const decl = ["$id:ID!", patch.title !== undefined ? "$t:String!" : "", patch.body !== undefined ? "$b:String!" : ""].filter(Boolean).join(",")
    await this.gql(`mutation(${decl}){ updateProjectV2DraftIssue(input:{draftIssueId:$id,${sets}}){ draftIssue { id } } }`, vars)
  }

  async deleteItem(itemId: string) {
    const id = await this.project()
    await this.gql(`mutation($p:ID!,$i:ID!){ deleteProjectV2Item(input:{projectId:$p,itemId:$i}){ deletedItemId } }`, { p: id, i: itemId })
  }
}

// No board: the card is the unit and goes in the reply.
export class NoBoard implements BoardProvider {
  readonly name = "none"
  private fail(): never {
    throw new Error("the profile says Project number: none; there is no board. Write the card into the reply instead")
  }
  async fields() {
    return []
  }
  async items() {
    return []
  }
  async createDraft(title: string, body: string) {
    process.stdout.write(`# ${title}\n\n${body}\n`)
    return { itemId: "none" }
  }
  async setSingleSelect() {}
  async getDraft(): Promise<{ title: string; body: string }> {
    return this.fail()
  }
  async updateDraft() {
    this.fail()
  }
  async deleteItem() {
    this.fail()
  }
}
