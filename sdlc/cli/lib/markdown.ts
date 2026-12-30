// A small line-based reader for the markdown shapes the templates use:
// headings, `- **Label:** value` fields, `**Label:** value` front matter, and
// fenced blocks (skipped). It is not a general markdown parser and does not
// need to be: the templates are the grammar.

export interface Section {
  level: number
  title: string
  line: number // 1-based line of the heading
  start: number // first body line index (0-based)
  end: number // exclusive
}

export interface Field {
  label: string
  value: string
  line: number // 1-based
}

export function splitLines(text: string): string[] {
  return text.replace(/\r\n/g, "\n").split("\n")
}

// Indices of lines that sit inside a fenced block (``` or ~~~).
export function fencedLines(lines: string[]): Set<number> {
  const inside = new Set<number>()
  let fence: string | null = null
  lines.forEach((l, i) => {
    const m = /^\s*(```|~~~)/.exec(l)
    if (m) {
      if (fence === null) fence = m[1]!
      else if (m[1] === fence) {
        fence = null
        inside.add(i)
        return
      }
    }
    if (fence !== null) inside.add(i)
  })
  return inside
}

export function sections(lines: string[]): Section[] {
  const fenced = fencedLines(lines)
  const out: Section[] = []
  lines.forEach((l, i) => {
    if (fenced.has(i)) return
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(l)
    if (m) out.push({ level: m[1]!.length, title: m[2]!, line: i + 1, start: i + 1, end: lines.length })
  })
  for (let i = 0; i < out.length; i++) {
    const cur = out[i]!
    for (let j = i + 1; j < out.length; j++) {
      if (out[j]!.level <= cur.level) {
        cur.end = out[j]!.line - 1
        break
      }
    }
  }
  return out
}

export function section(secs: Section[], title: string, level?: number): Section | undefined {
  const t = title.trim().toLowerCase()
  return secs.find((s) => s.title.trim().toLowerCase() === t && (level === undefined || s.level === level))
}

// `- **Label:** value` list fields, and `**Label:** value` bare lines.
export function fields(lines: string[], start = 0, end = lines.length): Field[] {
  const fenced = fencedLines(lines)
  const out: Field[] = []
  for (let i = start; i < end; i++) {
    if (fenced.has(i)) continue
    const l = lines[i]!
    // `- **Label:** value` or `**Label:** value` (or `**Label**: value`). The
    // colon is required: a wrapped sentence that happens to start with bold
    // text is prose, not a field.
    const m = /^\s*(?:[-*]\s+)?\*\*([^*]{1,60}?)(?::\*\*|\*\*:)\s*(.*)$/.exec(l)
    if (m) out.push({ label: m[1]!.trim(), value: m[2]!.trim(), line: i + 1 })
  }
  return out
}

export function field(fs: Field[], label: string): Field | undefined {
  const t = label.toLowerCase()
  return fs.find((f) => f.label.toLowerCase() === t)
}

// First backticked span in a value, or the value up to an em-dash aside.
export function commandOf(value: string): string {
  const m = /`([^`]+)`/.exec(value)
  if (m) return m[1]!.trim()
  return value.split(/\s—\s|\s-\s/)[0]!.trim()
}

export function listItems(lines: string[], start: number, end: number): { text: string; line: number; indent: number }[] {
  const fenced = fencedLines(lines)
  const out: { text: string; line: number; indent: number }[] = []
  for (let i = start; i < end; i++) {
    if (fenced.has(i)) continue
    const m = /^(\s*)(?:[-*]|\d+\.)\s+(.*)$/.exec(lines[i]!)
    if (m) out.push({ text: m[2]!, line: i + 1, indent: m[1]!.length })
  }
  return out
}

// Body text of a section, without fenced blocks and without `[//]: #`
// comment lines, which a template uses for guidance and a card never keeps.
export function bodyText(lines: string[], start: number, end: number): string {
  const fenced = fencedLines(lines)
  return lines
    .slice(start, end)
    .filter((l, i) => !fenced.has(start + i) && !/^\[\/\/\]:\s*#/.test(l))
    .join("\n")
    .trim()
}

// Placeholder text a template leaves for the author: <like this>, but not
// `<N>` inside a value that is otherwise filled, and nothing inside backticks.
export function placeholders(text: string): string[] {
  const noCode = text.replace(/`[^`]*`/g, "")
  return [...noCode.matchAll(/<([A-Za-z][^<>\n]{2,})>/g)]
    .map((m) => m[0])
    .filter((p) => !/^<[a-z]+:\/\//i.test(p) && !/^<[^ >]+@[^ >]+>$/.test(p)) // autolinks are not placeholders
    .filter((p) => !/^<\/?[a-z][a-z0-9]*(\s+[a-z-]+(=[^>\s]*)?)*\s*\/?>$/.test(p)) // nor html tags like <kbd> or <br/>
}
