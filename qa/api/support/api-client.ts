import type {APIRequestContext} from "@playwright/test"

import {
  type EvidenceRecorder,
  serializeEvidenceError,
} from "./evidence-recorder"
import type {BugTier} from "./execution-context"

const DEFAULT_REQUEST_TIMEOUT_MS = 10_000

type QueryParams = Record<string, string | number | boolean>

type HeaderOverrides = Readonly<{
  candidateId?: string | null
  bugsTier?: string | null
  headers?: Readonly<Record<string, string>>
}>

type RequestOptions = HeaderOverrides &
  Readonly<{
    method: "GET" | "POST"
    path: string
    data?: unknown
    params?: QueryParams
  }>

export type ApiResponse<T = unknown> = Readonly<{
  status: number
  ok: boolean
  headers: Readonly<Record<string, string>>
  body: T
}>

export type CreateOrderInput = Readonly<{
  instrument_id: number
  side: "BUY" | "SELL"
  type: "MARKET" | "LIMIT"
  quantity: number
  price?: number
}>

type TradingApiClientOptions = Readonly<{
  request: APIRequestContext
  candidateId: string
  bugsTier: BugTier
  recorder: EvidenceRecorder
}>

async function parseResponseBody(response: {
  text(): Promise<string>
}): Promise<unknown> {
  const text = await response.text()

  if (!text) {
    return undefined
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

export class TradingApiClient {
  private readonly request: APIRequestContext

  private readonly candidateId: string

  private readonly bugsTier: BugTier

  private readonly recorder: EvidenceRecorder

  constructor({
    request,
    candidateId,
    bugsTier,
    recorder,
  }: TradingApiClientOptions) {
    this.request = request
    this.candidateId = candidateId
    this.bugsTier = bugsTier
    this.recorder = recorder
  }

  getCandidateId(): string {
    return this.candidateId
  }

  getInstruments(overrides?: HeaderOverrides): Promise<ApiResponse> {
    return this.send({
      method: "GET",
      path: "/instruments",
      ...overrides,
    })
  }

  search(query: string, overrides?: HeaderOverrides): Promise<ApiResponse> {
    return this.send({
      method: "GET",
      path: "/search",
      params: {query},
      ...overrides,
    })
  }

  getPortfolio(overrides?: HeaderOverrides): Promise<ApiResponse> {
    return this.send({
      method: "GET",
      path: "/portfolio",
      ...overrides,
    })
  }

  getOrders(overrides?: HeaderOverrides): Promise<ApiResponse> {
    return this.send({
      method: "GET",
      path: "/orders",
      ...overrides,
    })
  }

  createOrder(
    data: CreateOrderInput,
    overrides?: HeaderOverrides
  ): Promise<ApiResponse> {
    return this.send({
      method: "POST",
      path: "/orders",
      data,
      ...overrides,
    })
  }

  reset(overrides?: HeaderOverrides): Promise<ApiResponse> {
    return this.send({
      method: "POST",
      path: "/reset",
      ...overrides,
    })
  }

  raw(options: RequestOptions): Promise<ApiResponse> {
    return this.send(options)
  }

  private async send({
    method,
    path,
    data,
    params,
    candidateId = this.candidateId,
    bugsTier = this.bugsTier,
    headers = {},
  }: RequestOptions): Promise<ApiResponse> {
    const requestHeaders: Record<string, string> = {...headers}

    if (candidateId !== null) {
      requestHeaders["X-Candidate-Id"] = candidateId
    }

    if (bugsTier !== null) {
      requestHeaders["X-Enable-Bugs"] = bugsTier
    }

    const startedAt = new Date().toISOString()
    const startedAtMs = Date.now()

    try {
      const response = await this.request.fetch(path, {
        method,
        headers: requestHeaders,
        data,
        params,
        failOnStatusCode: false,
        timeout: DEFAULT_REQUEST_TIMEOUT_MS,
      })

      const body = await parseResponseBody(response)
      const responseHeaders = response.headers()
      const durationMs = Date.now() - startedAtMs

      this.recorder.recordHttpInteraction({
        startedAt,
        durationMs,
        request: {
          method,
          url: response.url(),
          headers: requestHeaders,
          body: data,
        },
        response: {
          status: response.status(),
          headers: responseHeaders,
          body,
        },
      })

      return {
        status: response.status(),
        ok: response.ok(),
        headers: responseHeaders,
        body,
      }
    } catch (error) {
      const durationMs = Date.now() - startedAtMs

      this.recorder.recordHttpInteraction({
        startedAt,
        durationMs,
        request: {
          method,
          url: path,
          headers: requestHeaders,
          body: data,
        },
        error: serializeEvidenceError(error),
      })

      throw error
    }
  }
}
