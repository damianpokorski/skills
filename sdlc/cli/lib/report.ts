export type Level = "error" | "warn" | "info"

export interface Finding {
  level: Level
  code: string
  message: string
  file?: string
  line?: number
}

export class Report {
  readonly findings: Finding[] = []
  constructor(
    readonly subject: string,
    private readonly json = false,
  ) {}

  add(level: Level, code: string, message: string, file?: string, line?: number) {
    this.findings.push({ level, code, message, file, line })
    return this
  }
  error(code: string, message: string, file?: string, line?: number) {
    return this.add("error", code, message, file, line)
  }
  warn(code: string, message: string, file?: string, line?: number) {
    return this.add("warn", code, message, file, line)
  }
  info(code: string, message: string, file?: string, line?: number) {
    return this.add("info", code, message, file, line)
  }

  count(level: Level) {
    return this.findings.filter((f) => f.level === level).length
  }
  get errors() {
    return this.count("error")
  }
  get hasErrors() {
    return this.errors > 0
  }

  // 0 clean, 1 errors. "Could not run" is thrown by the command, not reported.
  exitCode() {
    return this.hasErrors ? 1 : 0
  }

  format(): string {
    const lines = this.findings.map((f) => {
      const where = f.file ? `${f.file}${f.line ? `:${f.line}` : ""}: ` : ""
      return `${f.level.padEnd(5)} ${f.code} ${where}${f.message}`
    })
    lines.push(
      `${this.subject}: ${this.errors} error(s), ${this.count("warn")} warning(s), ${this.count("info")} note(s)`,
    )
    return lines.join("\n")
  }

  print(): number {
    if (this.json) {
      console.log(JSON.stringify({ subject: this.subject, findings: this.findings }, null, 2))
    } else {
      console.log(this.format())
    }
    return this.exitCode()
  }
}
