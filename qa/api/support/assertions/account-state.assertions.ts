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

export async function captureAccountState(
  api: TradingApiClient
): Promise<AccountState> {
  const portfolioResponse = await api.getPortfolio()

  expect(
    portfolioResponse.status,
    "GET /portfolio should return HTTP 200 while capturing account state"
  ).toBe(200)

  const ordersResponse = await api.getOrders()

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
