import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from "@playwright/test/reporter"
import {existsSync} from "node:fs"
import path from "node:path"
import {pathToFileURL} from "node:url"

import {getRunReportPaths} from "../support/report-paths"
import {createTestIdentity} from "../support/test-identity"

const LINE_WIDTH = 76

const useColor =
  Boolean(process.stdout.isTTY) &&
  !process.env.NO_COLOR &&
  process.env.TERM !== "dumb"

const ansi = {
  reset: "\u001B[0m",
  bold: "\u001B[1m",
  dim: "\u001B[2m",
  green: "\u001B[32m",
  red: "\u001B[31m",
  yellow: "\u001B[33m",
  cyan: "\u001B[36m",
  blue: "\u001B[34m",
} as const

type FinalTestResult = Readonly<{
  test: TestCase
  result: TestResult
}>

function color(value: string, code: string): string {
  return useColor ? `${code}${value}${ansi.reset}` : value
}

function separator(): string {
  return "─".repeat(LINE_WIDTH)
}

function formatDuration(durationMs: number): string {
  if (durationMs < 1000) {
    return `${durationMs}ms`
  }

  return `${(durationMs / 1000).toFixed(1)}s`
}

function getMetadataString(
  metadata: Readonly<Record<string, unknown>>,
  key: string,
  fallback: string
): string {
  const value = metadata[key]

  return typeof value === "string" && value.trim() ? value : fallback
}

function getScenarioId(test: TestCase): string {
  const match = test.title.match(/^\[(API-\d{2})\]/)

  return match?.[1] ?? "API-??"
}

function getReadableTitle(test: TestCase): string {
  return test.title.replace(/^\[API-\d{2}\]\s*/, "")
}

function getEvidencePath(
  test: TestCase,
  result: TestResult,
  runId: string
): string | undefined {
  try {
    const identity = createTestIdentity(test.title, test.id, result.retry)
    const evidencePath = path.join(
      getRunReportPaths(runId).evidence,
      identity.executionKey,
      "evidence.json"
    )

    return existsSync(evidencePath) ? evidencePath : undefined
  } catch {
    return undefined
  }
}

function getFirstErrorLine(result: TestResult): string | undefined {
  const message = result.error?.message

  if (!message) {
    return undefined
  }

  return message
    .split(/\r?\n/)
    .map(line => line.trim())
    .find(Boolean)
}

function formatTags(test: TestCase): string {
  return test.tags.join(" ")
}

export default class ConsoleReporter implements Reporter {
  private runId = "unknown"

  private bugsTier = "unknown"

  private startedAtMs = Date.now()

  private readonly finalResults = new Map<string, FinalTestResult>()

  onBegin(config: FullConfig, suite: Suite): void {
    this.startedAtMs = Date.now()

    const metadata = config.metadata as Readonly<Record<string, unknown>>

    this.runId = getMetadataString(
      metadata,
      "runId",
      process.env.QA_RUN_ID ?? "unknown"
    )

    this.bugsTier = getMetadataString(
      metadata,
      "bugsTier",
      process.env.QA_BUGS_TIER ?? "unknown"
    )

    const total = suite.allTests().length

    process.stdout.write(`\n${separator()}\n`)
    process.stdout.write(`${color(" COCOS API AUTOMATION", ansi.bold)}\n`)
    process.stdout.write(`${color(" Run", ansi.cyan)}       ${this.runId}\n`)
    process.stdout.write(`${color(" Bugs tier", ansi.cyan)} ${this.bugsTier}\n`)
    process.stdout.write(`${color(" Tests", ansi.cyan)}     ${total}\n`)
    process.stdout.write(`${separator()}\n\n`)
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    this.finalResults.set(test.id, {test, result})

    const scenarioId = getScenarioId(test)
    const title = getReadableTitle(test)
    const duration = formatDuration(result.duration)

    let statusLabel: string
    let symbol: string
    let statusColor: string

    if (result.status === "passed" && result.retry > 0) {
      statusLabel = "FLAKY"
      symbol = "!"
      statusColor = ansi.yellow
    } else if (result.status === "passed") {
      statusLabel = "PASS"
      symbol = "✓"
      statusColor = ansi.green
    } else if (result.status === "skipped") {
      statusLabel = "SKIP"
      symbol = "○"
      statusColor = ansi.yellow
    } else {
      statusLabel = "FAIL"
      symbol = "✗"
      statusColor = ansi.red
    }

    process.stdout.write(
      `${color(`${symbol} ${statusLabel}`, statusColor)}  ` +
        `${color(scenarioId, ansi.bold)}  ${title}  ` +
        `${color(duration, ansi.dim)}\n`
    )

    const tags = formatTags(test)

    if (tags) {
      process.stdout.write(`        ${color(tags, ansi.dim)}\n`)
    }

    const errorLine = getFirstErrorLine(result)

    if (errorLine) {
      process.stdout.write(`        ${color(errorLine, ansi.red)}\n`)
    }

    const evidencePath = getEvidencePath(test, result, this.runId)

    if (evidencePath) {
      const evidenceUrl = pathToFileURL(evidencePath).href

      process.stdout.write(
        `        Evidence → ${color(evidenceUrl, ansi.blue)}\n`
      )
    } else {
      process.stdout.write(
        `        ${color("Evidence → unavailable", ansi.dim)}\n`
      )
    }

    process.stdout.write("\n")
  }

  onEnd(_result: FullResult): void {
    const results = [...this.finalResults.values()]

    const passed = results.filter(
      ({result}) => result.status === "passed" && result.retry === 0
    ).length

    const flaky = results.filter(
      ({result}) => result.status === "passed" && result.retry > 0
    ).length

    const skipped = results.filter(
      ({result}) => result.status === "skipped"
    ).length

    const failed = results.length - passed - flaky - skipped

    const duration = formatDuration(Date.now() - this.startedAtMs)

    const evidenceRoot = pathToFileURL(
      getRunReportPaths(this.runId).evidence
    ).href

    process.stdout.write(`${separator()}\n`)
    process.stdout.write(
      ` Total ${results.length}  ` +
        `${color(`Passed ${passed}`, ansi.green)}  ` +
        `${color(`Failed ${failed}`, failed > 0 ? ansi.red : ansi.dim)}  ` +
        `${color(`Flaky ${flaky}`, flaky > 0 ? ansi.yellow : ansi.dim)}  ` +
        `${color(`Skipped ${skipped}`, ansi.dim)}\n`
    )

    process.stdout.write(` Duration ${duration}\n`)

    process.stdout.write(` Evidence root → ${color(evidenceRoot, ansi.blue)}\n`)

    process.stdout.write(`${separator()}\n\n`)
  }
}
