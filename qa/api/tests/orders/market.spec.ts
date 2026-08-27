import {
  instrumentsResponseSchema,
  orderResponseSchema,
  ordersResponseSchema,
  portfolioResponseSchema,
} from "../../contracts/schemas"
import {expectMoney} from "../../support/assertions/money.assertions"
import {expect, test} from "../../support/fixtures"
import {getTestInstrument} from "../../support/test-data"

const MARKET_BUY_QUANTITY = 10

test.describe("[API-04] MARKET BUY", () => {
  test(
    "[API-04] MARKET BUY updates order, cash, holdings and history consistently",
    {
      tag: ["@api", "@p0", "@smoke", "@regression"],
    },
    async ({cleanApi}) => {
      const instrumentsResponse = await cleanApi.getInstruments()

      expect(
        instrumentsResponse.status,
        "GET /instruments should return HTTP 200"
      ).toBe(200)

      const instruments = instrumentsResponseSchema.parse(
        instrumentsResponse.body
      )

      const instrument = getTestInstrument(instruments)

      const initialPortfolioResponse = await cleanApi.getPortfolio()

      expect(
        initialPortfolioResponse.status,
        "GET /portfolio should return HTTP 200 before the order"
      ).toBe(200)

      const initialPortfolio = portfolioResponseSchema.parse(
        initialPortfolioResponse.body
      )

      const expectedNotional = instrument.last_price * MARKET_BUY_QUANTITY

      expect(
        initialPortfolio.cash,
        "Test account should have enough cash for the MARKET BUY"
      ).toBeGreaterThanOrEqual(expectedNotional)

      const orderResponse = await cleanApi.createOrder({
        instrument_id: instrument.id,
        side: "BUY",
        type: "MARKET",
        quantity: MARKET_BUY_QUANTITY,
      })

      expect(
        orderResponse.status,
        "POST /orders should create a MARKET order"
      ).toBe(201)

      const order = orderResponseSchema.parse(orderResponse.body)

      expect(order.candidate_id).toBe(cleanApi.getCandidateId())
      expect(order.instrument_id).toBe(instrument.id)
      expect(order.side).toBe("BUY")
      expect(order.type).toBe("MARKET")
      expect(order.quantity).toBe(MARKET_BUY_QUANTITY)
      expect(order.status).toBe("FILLED")

      expectMoney(
        order.price,
        instrument.last_price,
        "MARKET BUY should execute at the instrument last_price"
      )

      const finalPortfolioResponse = await cleanApi.getPortfolio()

      expect(
        finalPortfolioResponse.status,
        "GET /portfolio should return HTTP 200 after the order"
      ).toBe(200)

      const finalPortfolio = portfolioResponseSchema.parse(
        finalPortfolioResponse.body
      )

      expectMoney(
        finalPortfolio.cash,
        initialPortfolio.cash - expectedNotional,
        "Cash should decrease by the exact MARKET BUY notional"
      )

      const holding = finalPortfolio.holdings.find(
        item => item.instrument_id === instrument.id
      )

      expect(
        holding,
        "Purchased instrument should exist in portfolio holdings"
      ).toBeDefined()

      expect(holding?.ticker).toBe(instrument.ticker)
      expect(holding?.quantity).toBe(MARKET_BUY_QUANTITY)

      if (!holding) {
        throw new Error(
          `Holding for instrument ${instrument.ticker} was not found`
        )
      }

      expectMoney(
        holding.last_price,
        instrument.last_price,
        "Holding last price should match the traded instrument"
      )

      expectMoney(
        holding.avg_cost_price,
        instrument.last_price,
        "Initial holding average cost should match execution price"
      )

      const ordersResponse = await cleanApi.getOrders()

      expect(ordersResponse.status, "GET /orders should return HTTP 200").toBe(
        200
      )

      const orders = ordersResponseSchema.parse(ordersResponse.body)

      const persistedOrder = orders.find(candidate => candidate.id === order.id)

      expect(
        persistedOrder,
        "Created MARKET BUY should appear in order history"
      ).toBeDefined()

      expect(persistedOrder).toEqual(order)
    }
  )
})
