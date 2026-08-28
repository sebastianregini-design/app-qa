export type MobileScenario = {
  id: string
  title: string
  tags?: readonly string[]
}

export type MobileStatus = "PASS" | "FAIL"

export type MobileArtifactLinks = {
  video?: string
  screenshot?: string
  pageSource?: string
  metadata?: string
}

type MobileResult = {
  scenario: MobileScenario
  status: MobileStatus
  durationMs: number
  bugsTier: string
  candidateId: string
  artifacts: MobileArtifactLinks
  error?: string
}

const ANSI = {
  blue: "\u001B[34m",
  cyan: "\u001B[36m",
  green: "\u001B[32m",
  red: "\u001B[31m",
  reset: "\u001B[0m",
}

const color = (value: string, ansi: string): string => {
  if (process.env.NO_COLOR === "1") {
    return value
  }

  return `${ansi}${value}${ANSI.reset}`
}

const green = (value: string): string => color(value, ANSI.green)

const red = (value: string): string => color(value, ANSI.red)

const blue = (value: string): string => color(value, ANSI.blue)

const cyan = (value: string): string => color(value, ANSI.cyan)

const separator = "────────────────────────────────────────────────────────────"

const formatDuration = (durationMs: number): string =>
  `${(durationMs / 1000).toFixed(1)}s`

const formatTags = (tags: readonly string[] | undefined): string =>
  tags?.map(tag => `[${tag}]`).join(" ") ?? ""

const writeLine = (value = ""): void => {
  process.stdout.write(`${value}\n`)
}

export const printMobileScenarioStart = (scenario: MobileScenario): void => {
  const tags = formatTags(scenario.tags)

  writeLine()
  writeLine(separator)
  writeLine(`${cyan("RUN")}  ${scenario.id} | ${scenario.title}`)

  if (tags.length > 0) {
    writeLine(`     ${tags}`)
  }

  writeLine(separator)
}

export const printMobileScenarioResult = ({
  scenario,
  status,
  durationMs,
  bugsTier,
  candidateId,
  artifacts,
  error,
}: MobileResult): void => {
  const statusLabel = status === "PASS" ? green("PASS") : red("FAIL")

  writeLine()
  writeLine(`${statusLabel} ${scenario.id} | ${scenario.title}`)

  writeLine(`     duration=${formatDuration(durationMs)} | bugs=${bugsTier}`)

  writeLine(`     candidate=${candidateId}`)

  if (error) {
    writeLine(`     Error      → ${red(error)}`)
  }

  if (artifacts.video) {
    writeLine(`     Video      → ${blue(artifacts.video)}`)
  }

  if (artifacts.screenshot) {
    writeLine(`     Screenshot → ${blue(artifacts.screenshot)}`)
  }

  if (artifacts.pageSource) {
    writeLine(`     UI source  → ${blue(artifacts.pageSource)}`)
  }

  if (artifacts.metadata) {
    writeLine(`     Metadata   → ${blue(artifacts.metadata)}`)
  }

  writeLine(separator)
  writeLine()
}
