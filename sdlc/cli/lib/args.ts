export interface Args {
  positional: string[]
  flags: Record<string, string | boolean | string[]>
}

const REPEATABLE = new Set(["cite"])

// --flag value, --flag=value, --bool, and positionals. No dependency, no magic.
export function parseArgs(argv: string[]): Args {
  const out: Args = { positional: [], flags: {} }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === undefined) continue
    if (!a.startsWith("--")) {
      out.positional.push(a)
      continue
    }
    const eq = a.indexOf("=")
    let key = eq === -1 ? a.slice(2) : a.slice(2, eq)
    let val: string | boolean
    if (eq !== -1) val = a.slice(eq + 1)
    else if (argv[i + 1] !== undefined && !argv[i + 1]!.startsWith("--") && !isBooleanFlag(key)) val = argv[++i]!
    else val = true
    if (REPEATABLE.has(key)) {
      const cur = (out.flags[key] as string[] | undefined) ?? []
      if (typeof val === "string") cur.push(val)
      out.flags[key] = cur
    } else {
      out.flags[key] = val
    }
  }
  return out
}

const BOOLEANS = new Set(["json", "ready", "fast", "force", "show", "verify", "strict", "no-commitlint", "reset", "dry-run", "keep", "yes", "legacy"])
function isBooleanFlag(k: string) {
  return BOOLEANS.has(k)
}

export function str(args: Args, key: string): string | undefined {
  const v = args.flags[key]
  return typeof v === "string" ? v : undefined
}
export function bool(args: Args, key: string): boolean {
  return args.flags[key] === true
}
export function list(args: Args, key: string): string[] {
  const v = args.flags[key]
  return Array.isArray(v) ? v : typeof v === "string" ? [v] : []
}
