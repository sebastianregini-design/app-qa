import {getMobileEnvironment} from "./environment"

type MarketOrderSide = "BUY" | "SELL"

type CreateMarketOrderOptions = {
  instrumentId: number
  side: MarketOrderSide
  quantity: number
}

type MobileOrder = Record<string, unknown>

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const parseJsonResponse = async (response: Response): Promise<unknown> =>
  response.json().catch(() => null)

const getMobileApiHeaders = (): Record<string, string> => {
  const environment = getMobileEnvironment()

  return {
    "Content-Type": "application/json",
    "X-Candidate-Id": environment.candidateId,
    "X-Enable-Bugs": environment.bugsTier,
  }
}

export const resetMobileCandidateState = async (): Promise<void> => {
  const environment = getMobileEnvironment()

  const response = await fetch(new URL("/reset", environment.apiBaseUrl), {
    method: "POST",
    headers: getMobileApiHeaders(),
    signal: AbortSignal.timeout(10_000),
  })

  const body = await parseJsonResponse(response)

  if (!response.ok || !isRecord(body) || body.ok !== true) {
    throw new Error(
      `Unable to reset mobile candidate state. HTTP ${response.status}: ${JSON.stringify(body)}`
    )
  }
}

export const getMobileOrders = async (): Promise<MobileOrder[]> => {
  const environment = getMobileEnvironment()

  const response = await fetch(new URL("/orders", environment.apiBaseUrl), {
    method: "GET",
    headers: getMobileApiHeaders(),
    signal: AbortSignal.timeout(10_000),
  })

  const body = await parseJsonResponse(response)

  if (
    response.status !== 200 ||
    !Array.isArray(body) ||
    !body.every(isRecord)
  ) {
    throw new Error(
      `Unable to read mobile candidate orders. HTTP ${response.status}: ${JSON.stringify(body)}`
    )
  }

  return body
}

export const createMobileMarketOrder = async ({
  instrumentId,
  side,
  quantity,
}: CreateMarketOrderOptions): Promise<void> => {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error(
      `MARKET order quantity must be a positive integer. Received: ${quantity}`
    )
  }

  const environment = getMobileEnvironment()

  const response = await fetch(new URL("/orders", environment.apiBaseUrl), {
    method: "POST",
    headers: getMobileApiHeaders(),
    body: JSON.stringify({
      instrument_id: instrumentId,
      side,
      type: "MARKET",
      quantity,
    }),
    signal: AbortSignal.timeout(10_000),
  })

  const body = await parseJsonResponse(response)

  if (response.status !== 201 || !isRecord(body)) {
    throw new Error(
      `Unable to create mobile MARKET ${side} seed order. HTTP ${response.status}: ${JSON.stringify(body)}`
    )
  }

  if (
    body.side !== side ||
    body.type !== "MARKET" ||
    body.quantity !== quantity ||
    body.status !== "FILLED"
  ) {
    throw new Error(
      `Unexpected MARKET ${side} seed order response: ${JSON.stringify(body)}`
    )
  }
}
