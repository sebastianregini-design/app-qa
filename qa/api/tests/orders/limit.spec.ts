import {
  instrumentsResponseSchema,
  orderResponseSchema,
  portfolioResponseSchema,
} from "../../contracts/schemas"
import {captureStableOrderObservation} from "../../support/assertions/account-state.assertions"
import {expectMoney} from "../../support/assertions/money.assertions"
import {expect, test} from "../../support/fixtures"
import {getTestInstrument} from "../../support/test-data"

const LIMIT_BUY_QUANTITY = 10
const LIMIT_SELL_SEED_QUANTITY = 10
const LIMIT_SELL_QUANTITY = 4

function buildLimitBuyPrice(lastPrice: number): number {
  const discountedPrice = Math.floor(lastPrice * 0.8 * 100) / 100

  return Math.max(0.01, discountedPrice)
}

function buildLimitSellPrice(lastPrice: number): number {
  const premiumPrice = Math.ceil(lastPrice * 1.2 * 100) / 100

  return Math.max(0.01, premiumPrice)
}

test.describe("LIMIT orders", () => {
  test(
    "[API-07] LIMIT BUY preserves financial invariants across valid states",
    {
      tag: ["@api", "@p0", "@regression"],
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
        "GET /portfolio should return HTTP 200 before LIMIT BUY"
      ).toBe(200)

      const initialPortfolio = portfolioResponseSchema.parse(
        initialPortfolioResponse.body
      )

      expect(
        initialPortfolio.holdings,
        "Clean account should start without holdings"
      ).toEqual([])

      const limitPrice = buildLimitBuyPrice(instrument.last_price)

      const reservedNotional = limitPrice * LIMIT_BUY_QUANTITY

      expect(
        initialPortfolio.cash,
        "Test account should have enough cash to reserve the LIMIT BUY"
      ).toBeGreaterThanOrEqual(reservedNotional)

      const orderResponse = await cleanApi.createOrder({
        instrument_id: instrument.id,
        side: "BUY",
        type: "LIMIT",
        quantity: LIMIT_BUY_QUANTITY,
        price: limitPrice,
      })

      expect(
        orderResponse.status,
        "POST /orders should create the LIMIT BUY"
      ).toBe(201)

      const createdOrder = orderResponseSchema.parse(orderResponse.body)

      expect(createdOrder.candidate_id).toBe(cleanApi.getCandidateId())
      expect(createdOrder.instrument_id).toBe(instrument.id)
      expect(createdOrder.side).toBe("BUY")
      expect(createdOrder.type).toBe("LIMIT")
      expect(createdOrder.quantity).toBe(LIMIT_BUY_QUANTITY)

      expectMoney(
        createdOrder.price,
        limitPrice,
        "LIMIT BUY should persist the requested limit price"
      )

      expect(
        createdOrder.status,
        "LIMIT order should be created initially as PENDING"
      ).toBe("PENDING")

      const observation = await captureStableOrderObservation(
        cleanApi,
        createdOrder.id
      )

      expect(observation.order.candidate_id).toBe(cleanApi.getCandidateId())
      expect(observation.order.instrument_id).toBe(instrument.id)
      expect(observation.order.side).toBe("BUY")
      expect(observation.order.type).toBe("LIMIT")
      expect(observation.order.quantity).toBe(LIMIT_BUY_QUANTITY)

      expectMoney(
        observation.order.price,
        limitPrice,
        "Persisted LIMIT BUY should retain the requested limit price"
      )

      const holding = observation.portfolio.holdings.find(
        item => item.instrument_id === instrument.id
      )

      switch (observation.order.status) {
        case "PENDING": {
          expectMoney(
            observation.portfolio.cash,
            initialPortfolio.cash - reservedNotional,
            "PENDING LIMIT BUY should reserve the required cash"
          )

          expect(
            holding,
            "PENDING LIMIT BUY must not create a filled holding"
          ).toBeUndefined()

          break
        }

        case "FILLED": {
          expectMoney(
            observation.portfolio.cash,
            initialPortfolio.cash -
              observation.order.price * LIMIT_BUY_QUANTITY,
            "FILLED LIMIT BUY should debit the executed notional"
          )

          expect(
            holding,
            "FILLED LIMIT BUY should create a holding"
          ).toBeDefined()

          if (!holding) {
            throw new Error(
              `Holding for ${instrument.ticker} was not found after FILLED LIMIT BUY`
            )
          }

          expect(holding.quantity).toBe(LIMIT_BUY_QUANTITY)

          expectMoney(
            holding.avg_cost_price,
            observation.order.price,
            "FILLED LIMIT BUY should use execution price as initial average cost"
          )

          break
        }

        case "REJECTED": {
          expectMoney(
            observation.portfolio.cash,
            initialPortfolio.cash,
            "REJECTED LIMIT BUY should release all reserved cash"
          )

          expect(
            holding,
            "REJECTED LIMIT BUY must not create a holding"
          ).toBeUndefined()

          break
        }
      }
    }
  )

  test(
    "[API-08] LIMIT SELL preserves financial invariants across valid states",
    {
      tag: ["@api", "@p0", "@regression"],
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
        "GET /portfolio should return HTTP 200 before preparing the SELL position"
      ).toBe(200)

      const initialPortfolio = portfolioResponseSchema.parse(
        initialPortfolioResponse.body
      )

      expect(
        initialPortfolio.holdings,
        "Clean account should start without holdings"
      ).toEqual([])

      const seedOrderResponse = await cleanApi.createOrder({
        instrument_id: instrument.id,
        side: "BUY",
        type: "MARKET",
        quantity: LIMIT_SELL_SEED_QUANTITY,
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

      expectMoney(
        seedOrder.price,
        instrument.last_price,
        "Seed MARKET BUY should execute at last_price"
      )

      const seededPortfolioResponse = await cleanApi.getPortfolio()

      expect(
        seededPortfolioResponse.status,
        "GET /portfolio should succeed after preparing the SELL position"
      ).toBe(200)

      const seededPortfolio = portfolioResponseSchema.parse(
        seededPortfolioResponse.body
      )

      expectMoney(
        seededPortfolio.cash,
        initialPortfolio.cash - seedOrder.price * LIMIT_SELL_SEED_QUANTITY,
        "Seed MARKET BUY should debit the expected cash"
      )

      const seededHolding = seededPortfolio.holdings.find(
        item => item.instrument_id === instrument.id
      )

      expect(
        seededHolding,
        "Seed MARKET BUY should create the position required for LIMIT SELL"
      ).toBeDefined()

      if (!seededHolding) {
        throw new Error(
          `Holding for ${instrument.ticker} was not found after seed BUY`
        )
      }

      expect(seededHolding.quantity).toBe(LIMIT_SELL_SEED_QUANTITY)

      const limitPrice = buildLimitSellPrice(instrument.last_price)

      const sellOrderResponse = await cleanApi.createOrder({
        instrument_id: instrument.id,
        side: "SELL",
        type: "LIMIT",
        quantity: LIMIT_SELL_QUANTITY,
        price: limitPrice,
      })

      expect(
        sellOrderResponse.status,
        "POST /orders should create the LIMIT SELL"
      ).toBe(201)

      const createdOrder = orderResponseSchema.parse(sellOrderResponse.body)

      expect(createdOrder.candidate_id).toBe(cleanApi.getCandidateId())
      expect(createdOrder.instrument_id).toBe(instrument.id)
      expect(createdOrder.side).toBe("SELL")
      expect(createdOrder.type).toBe("LIMIT")
      expect(createdOrder.quantity).toBe(LIMIT_SELL_QUANTITY)

      expectMoney(
        createdOrder.price,
        limitPrice,
        "LIMIT SELL should persist the requested limit price"
      )

      expect(
        createdOrder.status,
        "LIMIT SELL should be created initially as PENDING"
      ).toBe("PENDING")

      const observation = await captureStableOrderObservation(
        cleanApi,
        createdOrder.id
      )

      expect(observation.order.candidate_id).toBe(cleanApi.getCandidateId())
      expect(observation.order.instrument_id).toBe(instrument.id)
      expect(observation.order.side).toBe("SELL")
      expect(observation.order.type).toBe("LIMIT")
      expect(observation.order.quantity).toBe(LIMIT_SELL_QUANTITY)

      expectMoney(
        observation.order.price,
        limitPrice,
        "Persisted LIMIT SELL should retain the requested limit price"
      )

      const holding = observation.portfolio.holdings.find(
        item => item.instrument_id === instrument.id
      )

      switch (observation.order.status) {
        case "PENDING": {
          expectMoney(
            observation.portfolio.cash,
            seededPortfolio.cash,
            "PENDING LIMIT SELL must not credit cash before execution"
          )

          expect(
            holding,
            "PENDING LIMIT SELL should keep the unreserved shares available"
          ).toBeDefined()

          if (!holding) {
            throw new Error(
              `Holding for ${instrument.ticker} disappeared while LIMIT SELL was PENDING`
            )
          }

          expect(
            holding.quantity,
            "PENDING LIMIT SELL should reserve only the requested shares"
          ).toBe(LIMIT_SELL_SEED_QUANTITY - LIMIT_SELL_QUANTITY)

          expectMoney(
            holding.avg_cost_price,
            seededHolding.avg_cost_price,
            "Reserving shares must not change average cost"
          )

          break
        }

        case "FILLED": {
          expectMoney(
            observation.portfolio.cash,
            seededPortfolio.cash +
              observation.order.price * LIMIT_SELL_QUANTITY,
            "FILLED LIMIT SELL should credit the executed notional"
          )

          expect(
            holding,
            "Partial FILLED LIMIT SELL should leave the remaining position"
          ).toBeDefined()

          if (!holding) {
            throw new Error(
              `Holding for ${instrument.ticker} disappeared after partial LIMIT SELL`
            )
          }

          expect(
            holding.quantity,
            "FILLED LIMIT SELL should reduce the holding by the sold quantity"
          ).toBe(LIMIT_SELL_SEED_QUANTITY - LIMIT_SELL_QUANTITY)

          expectMoney(
            holding.avg_cost_price,
            seededHolding.avg_cost_price,
            "Partial LIMIT SELL must preserve average cost of remaining shares"
          )

          break
        }

        case "REJECTED": {
          expectMoney(
            observation.portfolio.cash,
            seededPortfolio.cash,
            "REJECTED LIMIT SELL must not change cash"
          )

          expect(
            holding,
            "REJECTED LIMIT SELL should release all reserved shares"
          ).toBeDefined()

          if (!holding) {
            throw new Error(
              `Holding for ${instrument.ticker} disappeared after rejected LIMIT SELL`
            )
          }

          expect(
            holding.quantity,
            "REJECTED LIMIT SELL should restore the complete holding"
          ).toBe(LIMIT_SELL_SEED_QUANTITY)

          expectMoney(
            holding.avg_cost_price,
            seededHolding.avg_cost_price,
            "REJECTED LIMIT SELL must preserve average cost"
          )

          break
        }
      }
    }
  )
})
