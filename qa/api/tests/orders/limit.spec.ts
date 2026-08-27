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

function buildLimitBuyPrice(lastPrice: number): number {
  const discountedPrice = Math.floor(lastPrice * 0.8 * 100) / 100

  return Math.max(0.01, discountedPrice)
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
})
