import {expect} from "@playwright/test"
import {type z} from "zod"

import {
  ordersResponseSchema,
  portfolioResponseSchema,
} from "../../contracts/schemas"
import type {TradingApiClient} from "../api-client"

type Portfolio = z.infer<typeof portfolioResponseSchema>
type Orders = z.infer<typeof ordersResponseSchema>

export type AccountState = Readonly<{
  portfolio: Portfolio
  orders: Orders
}>

export type StableOrderObservation = Readonly<{
  order: Orders[number]
  portfolio: Portfolio
}>

export async function captureAccountState(
  api: TradingApiClient,
  candidateId?: string
): Promise<AccountState> {
  const portfolioResponse =
    candidateId === undefined
      ? await api.getPortfolio()
      : await api.raw({
          method: "GET",
          path: "/portfolio",
          candidateId,
        })

  expect(
    portfolioResponse.status,
    "GET /portfolio should return HTTP 200 while capturing account state"
  ).toBe(200)

  const ordersResponse =
    candidateId === undefined
      ? await api.getOrders()
      : await api.raw({
          method: "GET",
          path: "/orders",
          candidateId,
        })

  expect(
    ordersResponse.status,
    "GET /orders should return HTTP 200 while capturing account state"
  ).toBe(200)

  return {
    portfolio: portfolioResponseSchema.parse(portfolioResponse.body),
    orders: ordersResponseSchema.parse(ordersResponse.body),
  }
}

export function expectAccountStateUnchanged(
  before: AccountState,
  after: AccountState
): void {
  expect(after.portfolio, "Rejected order must not mutate portfolio").toEqual(
    before.portfolio
  )

  expect(after.orders, "Rejected order must not be persisted").toEqual(
    before.orders
  )
}

export async function captureStableOrderObservation(
  api: TradingApiClient,
  orderId: number,
  maxAttempts = 3
): Promise<StableOrderObservation> {
  if (maxAttempts < 1) {
    throw new Error("maxAttempts must be at least 1")
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const beforeOrdersResponse = await api.getOrders()

    expect(
      beforeOrdersResponse.status,
      "GET /orders should return HTTP 200 before observing portfolio"
    ).toBe(200)

    const beforeOrders = ordersResponseSchema.parse(beforeOrdersResponse.body)

    const beforeOrder = beforeOrders.find(order => order.id === orderId)

    expect(
      beforeOrder,
      `Order ${orderId} should exist before observing portfolio`
    ).toBeDefined()

    if (!beforeOrder) {
      throw new Error(`Order ${orderId} was not found`)
    }

    const portfolioResponse = await api.getPortfolio()

    expect(
      portfolioResponse.status,
      "GET /portfolio should return HTTP 200 while observing LIMIT state"
    ).toBe(200)

    const portfolio = portfolioResponseSchema.parse(portfolioResponse.body)

    const afterOrdersResponse = await api.getOrders()

    expect(
      afterOrdersResponse.status,
      "GET /orders should return HTTP 200 after observing portfolio"
    ).toBe(200)

    const afterOrders = ordersResponseSchema.parse(afterOrdersResponse.body)

    const afterOrder = afterOrders.find(order => order.id === orderId)

    expect(
      afterOrder,
      `Order ${orderId} should exist after observing portfolio`
    ).toBeDefined()

    if (!afterOrder) {
      throw new Error(`Order ${orderId} was not found`)
    }

    if (beforeOrder.status === afterOrder.status) {
      return {
        order: afterOrder,
        portfolio,
      }
    }
  }

  throw new Error(
    `Could not capture a stable observation for order ${orderId} after ${maxAttempts} attempts`
  )
}
