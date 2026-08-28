import {mkdir, writeFile} from "node:fs/promises"
import path from "node:path"

import type {BugTier} from "./execution-context"

const SENSITIVE_HEADERS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "api-key",
])

export type EvidenceStatus =
  | "passed"
  | "failed"
  | "timedOut"
  | "skipped"
  | "interrupted"

export type EvidenceTestDescriptor = Readonly<{
  scenarioId: string
  title: string
  tags: readonly string[]
}>

export type EvidenceExecutionDescriptor = Readonly<{
  runId: string
  bugsTier: BugTier
  candidateId: string
  workerIndex: number
}>

export type HttpEvidenceRequest = Readonly<{
  method: string
  url: string
  headers?: Readonly<Record<string, string>>
  body?: unknown
}>

export type HttpEvidenceResponse = Readonly<{
  status: number
  headers?: Readonly<Record<string, string>>
  body?: unknown
}>

export type HttpEvidenceInteraction = Readonly<{
  startedAt: string
  durationMs: number
  request: HttpEvidenceRequest
  response?: HttpEvidenceResponse
  error?: EvidenceError
}>

export type EvidenceError = Readonly<{
  name: string
  message: string
  stack?: string
}>

type FinalizeEvidenceOptions = Readonly<{
  status: EvidenceStatus
  durationMs: number
}>

type EvidenceDocument = Readonly<{
  schemaVersion: 1
  test: {
    scenarioId: string
    title: string
    tags: readonly string[]
    status: EvidenceStatus
    durationMs: number
    startedAt: string
    finishedAt: string
  }
  execution: EvidenceExecutionDescriptor
  http: readonly HttpEvidenceInteraction[]
  errors: readonly EvidenceError[]
}>

function sanitizeHeaders(
  headers?: Readonly<Record<string, string>>
): Record<string, string> | undefined {
  if (!headers) {
    return undefined
  }

  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [
      name,
      SENSITIVE_HEADERS.has(name.toLowerCase()) ? "[REDACTED]" : value,
    ])
  )
}

export function serializeEvidenceError(error: unknown): EvidenceError {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    }
  }

  if (typeof error === "object" && error !== null) {
    const candidate = error as {
      name?: unknown
      message?: unknown
      stack?: unknown
    }

    if (typeof candidate.message === "string") {
      return {
        name: typeof candidate.name === "string" ? candidate.name : "Error",
        message: candidate.message,
        stack:
          typeof candidate.stack === "string" ? candidate.stack : undefined,
      }
    }
  }

  return {
    name: "UnknownError",
    message: String(error),
  }
}

export class EvidenceRecorder {
  private readonly startedAt = new Date().toISOString()

  private readonly interactions: HttpEvidenceInteraction[] = []

  private readonly errors: EvidenceError[] = []

  constructor(
    private readonly test: EvidenceTestDescriptor,
    private readonly execution: EvidenceExecutionDescriptor
  ) {}

  recordHttpInteraction(interaction: HttpEvidenceInteraction): void {
    this.interactions.push({
      ...interaction,
      request: {
        ...interaction.request,
        headers: sanitizeHeaders(interaction.request.headers),
      },
      response: interaction.response
        ? {
            ...interaction.response,
            headers: sanitizeHeaders(interaction.response.headers),
          }
        : undefined,
    })
  }

  recordError(error: unknown): void {
    this.errors.push(serializeEvidenceError(error))
  }

  async write(
    filePath: string,
    {status, durationMs}: FinalizeEvidenceOptions
  ): Promise<string> {
    const absolutePath = path.resolve(filePath)

    const document: EvidenceDocument = {
      schemaVersion: 1,
      test: {
        ...this.test,
        status,
        durationMs,
        startedAt: this.startedAt,
        finishedAt: new Date().toISOString(),
      },
      execution: this.execution,
      http: this.interactions,
      errors: this.errors,
    }

    await mkdir(path.dirname(absolutePath), {recursive: true})
    await writeFile(
      absolutePath,
      `${JSON.stringify(document, null, 2)}\n`,
      "utf8"
    )

    return absolutePath
  }
}
