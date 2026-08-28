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
const MARKET_SELL_QUANTITY = 4

test.describe("MARKET orders", () => {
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

      if (!holding) {
        throw new Error(
          `Holding for instrument ${instrument.ticker} was not found`
        )
      }

      expect(holding.ticker).toBe(instrument.ticker)
      expect(holding.quantity).toBe(MARKET_BUY_QUANTITY)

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

  test(
    "[API-05] MARKET SELL credits cash and reduces the existing holding consistently",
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
        "GET /portfolio should return HTTP 200 before preparing the position"
      ).toBe(200)

      const initialPortfolio = portfolioResponseSchema.parse(
        initialPortfolioResponse.body
      )

      const seedOrderResponse = await cleanApi.createOrder({
        instrument_id: instrument.id,
        side: "BUY",
        type: "MARKET",
        quantity: MARKET_BUY_QUANTITY,
      })

      expect(
        seedOrderResponse.status,
        "Seed MARKET BUY should be created successfully"
      ).toBe(201)

      const seedOrder = orderResponseSchema.parse(seedOrderResponse.body)

      expect(
        seedOrder.status,
        "Seed MARKET BUY should be filled immediately"
      ).toBe("FILLED")

      const seededPortfolioResponse = await cleanApi.getPortfolio()

      expect(
        seededPortfolioResponse.status,
        "GET /portfolio should succeed after preparing the position"
      ).toBe(200)

      const seededPortfolio = portfolioResponseSchema.parse(
        seededPortfolioResponse.body
      )

      const seededHolding = seededPortfolio.holdings.find(
        item => item.instrument_id === instrument.id
      )

      expect(
        seededHolding,
        "Seed MARKET BUY should create the position required for SELL"
      ).toBeDefined()

      if (!seededHolding) {
        throw new Error(
          `Holding for instrument ${instrument.ticker} was not found after seed BUY`
        )
      }

      expect(seededHolding.quantity).toBe(MARKET_BUY_QUANTITY)

      const sellOrderResponse = await cleanApi.createOrder({
        instrument_id: instrument.id,
        side: "SELL",
        type: "MARKET",
        quantity: MARKET_SELL_QUANTITY,
      })

      expect(
        sellOrderResponse.status,
        "POST /orders should create the MARKET SELL"
      ).toBe(201)

      const sellOrder = orderResponseSchema.parse(sellOrderResponse.body)

      expect(sellOrder.candidate_id).toBe(cleanApi.getCandidateId())
      expect(sellOrder.instrument_id).toBe(instrument.id)
      expect(sellOrder.side).toBe("SELL")
      expect(sellOrder.type).toBe("MARKET")
      expect(sellOrder.quantity).toBe(MARKET_SELL_QUANTITY)
      expect(sellOrder.status).toBe("FILLED")

      expectMoney(
        sellOrder.price,
        instrument.last_price,
        "MARKET SELL should execute at the instrument last_price"
      )

      const finalPortfolioResponse = await cleanApi.getPortfolio()

      expect(
        finalPortfolioResponse.status,
        "GET /portfolio should return HTTP 200 after MARKET SELL"
      ).toBe(200)

      const finalPortfolio = portfolioResponseSchema.parse(
        finalPortfolioResponse.body
      )

      const expectedCash =
        initialPortfolio.cash -
        seedOrder.price * MARKET_BUY_QUANTITY +
        sellOrder.price * MARKET_SELL_QUANTITY

      expectMoney(
        finalPortfolio.cash,
        expectedCash,
        "Cash should reflect both the seed BUY debit and MARKET SELL credit"
      )

      const finalHolding = finalPortfolio.holdings.find(
        item => item.instrument_id === instrument.id
      )

      expect(
        finalHolding,
        "Partially sold position should remain in portfolio"
      ).toBeDefined()

      if (!finalHolding) {
        throw new Error(
          `Holding for instrument ${instrument.ticker} disappeared after partial SELL`
        )
      }

      expect(finalHolding.ticker).toBe(instrument.ticker)

      expect(
        finalHolding.quantity,
        "Holding quantity should decrease only by the sold quantity"
      ).toBe(MARKET_BUY_QUANTITY - MARKET_SELL_QUANTITY)

      expectMoney(
        finalHolding.avg_cost_price,
        seededHolding.avg_cost_price,
        "Partial SELL should preserve the average cost of the remaining position"
      )

      const ordersResponse = await cleanApi.getOrders()

      expect(ordersResponse.status, "GET /orders should return HTTP 200").toBe(
        200
      )

      const orders = ordersResponseSchema.parse(ordersResponse.body)

      expect(
        orders.length,
        "Exactly the seed BUY and MARKET SELL should exist"
      ).toBe(2)

      const persistedSellOrder = orders.find(
        candidate => candidate.id === sellOrder.id
      )

      expect(
        persistedSellOrder,
        "Created MARKET SELL should appear in order history"
      ).toBeDefined()

      expect(persistedSellOrder).toEqual(sellOrder)

      const persistedSeedOrder = orders.find(
        candidate => candidate.id === seedOrder.id
      )

      expect(
        persistedSeedOrder,
        "Seed MARKET BUY should remain in order history"
      ).toBeDefined()
    }
  )
})
