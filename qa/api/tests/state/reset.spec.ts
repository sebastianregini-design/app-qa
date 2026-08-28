import {
  INITIAL_CASH,
  instrumentsResponseSchema,
  orderResponseSchema,
  ordersResponseSchema,
  portfolioResponseSchema,
  resetResponseSchema,
} from "../../contracts/schemas"
import {expect, test} from "../../support/fixtures"
import {getTestInstrument} from "../../support/test-data"

test(
  "[API-01] Reset restores the initial account state",
  {
    tag: ["@api", "@p0", "@smoke", "@regression"],
  },
  async ({api}) => {
    await test.step("Given an isolated candidate with trading activity", async () => {
      const instrumentsResponse = await api.getInstruments()

      expect(
        instrumentsResponse.status,
        "GET /instruments should succeed"
      ).toBe(200)

      const instruments = instrumentsResponseSchema.parse(
        instrumentsResponse.body
      )

      const instrument = getTestInstrument(instruments)

      const orderResponse = await api.createOrder({
        instrument_id: instrument.id,
        side: "BUY",
        type: "MARKET",
        quantity: 1,
      })

      expect(orderResponse.ok, "Seed MARKET BUY should succeed").toBe(true)

      const order = orderResponseSchema.parse(orderResponse.body)

      expect(order.status, "Seed MARKET BUY should be filled immediately").toBe(
        "FILLED"
      )

      const portfolioResponse = await api.getPortfolio()

      expect(
        portfolioResponse.status,
        "GET /portfolio should succeed before reset"
      ).toBe(200)

      const portfolio = portfolioResponseSchema.parse(portfolioResponse.body)

      expect(
        portfolio.cash,
        "Seed order should modify available cash"
      ).toBeLessThan(INITIAL_CASH)

      expect(
        portfolio.holdings.length,
        "Seed order should create at least one holding"
      ).toBeGreaterThan(0)

      const ordersResponse = await api.getOrders()

      expect(
        ordersResponse.status,
        "GET /orders should succeed before reset"
      ).toBe(200)

      const orders = ordersResponseSchema.parse(ordersResponse.body)

      expect(
        orders.length,
        "Seed order should exist before reset"
      ).toBeGreaterThan(0)
    })

    await test.step("When the candidate state is reset", async () => {
      const resetResponse = await api.reset()

      expect(resetResponse.status, "POST /reset should return HTTP 200").toBe(
        200
      )

      const resetResult = resetResponseSchema.parse(resetResponse.body)

      expect(resetResult.ok).toBe(true)
    })

    await test.step("Then portfolio and orders return to their initial state", async () => {
      const portfolioResponse = await api.getPortfolio()

      expect(
        portfolioResponse.status,
        "GET /portfolio should succeed after reset"
      ).toBe(200)

      const portfolio = portfolioResponseSchema.parse(portfolioResponse.body)

      expect(portfolio.cash, "Cash should return to the initial balance").toBe(
        INITIAL_CASH
      )

      expect(
        portfolio.holdings,
        "Holdings should be empty after reset"
      ).toEqual([])

      const ordersResponse = await api.getOrders()

      expect(
        ordersResponse.status,
        "GET /orders should succeed after reset"
      ).toBe(200)

      const orders = ordersResponseSchema.parse(ordersResponse.body)

      expect(orders, "Order history should be empty after reset").toEqual([])
    })
  }
)
