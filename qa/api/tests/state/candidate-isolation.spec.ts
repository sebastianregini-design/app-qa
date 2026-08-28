import {
  INITIAL_CASH,
  instrumentsResponseSchema,
  orderResponseSchema,
  resetResponseSchema,
} from "../../contracts/schemas"
import {captureAccountState} from "../../support/assertions/account-state.assertions"
import {expectMoney} from "../../support/assertions/money.assertions"
import {expect, test} from "../../support/fixtures"
import {getTestInstrument} from "../../support/test-data"

const CANDIDATE_A_QUANTITY = 10
const CANDIDATE_B_QUANTITY = 3

test.describe("[API-09] Candidate isolation", () => {
  test(
    "[API-09] Candidates maintain independent cash, holdings and order history",
    {
      tag: ["@api", "@p0", "@smoke", "@regression"],
    },
    async ({cleanApi}) => {
      const candidateA = cleanApi.getCandidateId()
      const candidateB = `${candidateA}-peer`

      expect(
        candidateB,
        "Isolation test requires two different candidate IDs"
      ).not.toBe(candidateA)

      const resetCandidateBResponse = await cleanApi.raw({
        method: "POST",
        path: "/reset",
        candidateId: candidateB,
      })

      expect(
        resetCandidateBResponse.status,
        "Candidate B reset should return HTTP 200"
      ).toBe(200)

      resetResponseSchema.parse(resetCandidateBResponse.body)

      const instrumentsResponse = await cleanApi.getInstruments()

      expect(
        instrumentsResponse.status,
        "GET /instruments should return HTTP 200"
      ).toBe(200)

      const instruments = instrumentsResponseSchema.parse(
        instrumentsResponse.body
      )

      const instrument = getTestInstrument(instruments)

      const initialCandidateA = await captureAccountState(cleanApi)

      const initialCandidateB = await captureAccountState(cleanApi, candidateB)

      expectMoney(
        initialCandidateA.portfolio.cash,
        INITIAL_CASH,
        "Candidate A should start with the initial cash balance"
      )

      expect(initialCandidateA.portfolio.holdings).toEqual([])
      expect(initialCandidateA.orders).toEqual([])

      expectMoney(
        initialCandidateB.portfolio.cash,
        INITIAL_CASH,
        "Candidate B should start with the initial cash balance"
      )

      expect(initialCandidateB.portfolio.holdings).toEqual([])
      expect(initialCandidateB.orders).toEqual([])

      const candidateAOrderResponse = await cleanApi.createOrder({
        instrument_id: instrument.id,
        side: "BUY",
        type: "MARKET",
        quantity: CANDIDATE_A_QUANTITY,
      })

      expect(
        candidateAOrderResponse.status,
        "Candidate A MARKET BUY should return HTTP 201"
      ).toBe(201)

      const candidateAOrder = orderResponseSchema.parse(
        candidateAOrderResponse.body
      )

      expect(candidateAOrder.candidate_id).toBe(candidateA)
      expect(candidateAOrder.status).toBe("FILLED")
      expect(candidateAOrder.side).toBe("BUY")
      expect(candidateAOrder.type).toBe("MARKET")
      expect(candidateAOrder.quantity).toBe(CANDIDATE_A_QUANTITY)

      const candidateAAfterOwnOrder = await captureAccountState(cleanApi)

      const candidateBAfterCandidateAOrder = await captureAccountState(
        cleanApi,
        candidateB
      )

      expectMoney(
        candidateAAfterOwnOrder.portfolio.cash,
        initialCandidateA.portfolio.cash -
          candidateAOrder.price * CANDIDATE_A_QUANTITY,
        "Candidate A cash should reflect only Candidate A order"
      )

      const candidateAHolding = candidateAAfterOwnOrder.portfolio.holdings.find(
        holding => holding.instrument_id === instrument.id
      )

      expect(
        candidateAHolding,
        "Candidate A should own the purchased instrument"
      ).toBeDefined()

      expect(candidateAHolding?.quantity).toBe(CANDIDATE_A_QUANTITY)

      expect(
        candidateAAfterOwnOrder.orders.some(
          order => order.id === candidateAOrder.id
        ),
        "Candidate A order should exist in Candidate A history"
      ).toBe(true)

      expect(
        candidateBAfterCandidateAOrder.portfolio,
        "Candidate A activity must not mutate Candidate B portfolio"
      ).toEqual(initialCandidateB.portfolio)

      expect(
        candidateBAfterCandidateAOrder.orders,
        "Candidate A activity must not appear in Candidate B order history"
      ).toEqual(initialCandidateB.orders)

      const candidateBOrderResponse = await cleanApi.raw({
        method: "POST",
        path: "/orders",
        candidateId: candidateB,
        data: {
          instrument_id: instrument.id,
          side: "BUY",
          type: "MARKET",
          quantity: CANDIDATE_B_QUANTITY,
        },
      })

      expect(
        candidateBOrderResponse.status,
        "Candidate B MARKET BUY should return HTTP 201"
      ).toBe(201)

      const candidateBOrder = orderResponseSchema.parse(
        candidateBOrderResponse.body
      )

      expect(candidateBOrder.candidate_id).toBe(candidateB)
      expect(candidateBOrder.status).toBe("FILLED")
      expect(candidateBOrder.side).toBe("BUY")
      expect(candidateBOrder.type).toBe("MARKET")
      expect(candidateBOrder.quantity).toBe(CANDIDATE_B_QUANTITY)

      const candidateAAfterCandidateBOrder = await captureAccountState(cleanApi)

      const candidateBAfterOwnOrder = await captureAccountState(
        cleanApi,
        candidateB
      )

      expect(
        candidateAAfterCandidateBOrder.portfolio,
        "Candidate B activity must not mutate Candidate A portfolio"
      ).toEqual(candidateAAfterOwnOrder.portfolio)

      expect(
        candidateAAfterCandidateBOrder.orders,
        "Candidate B activity must not mutate Candidate A order history"
      ).toEqual(candidateAAfterOwnOrder.orders)

      expectMoney(
        candidateBAfterOwnOrder.portfolio.cash,
        initialCandidateB.portfolio.cash -
          candidateBOrder.price * CANDIDATE_B_QUANTITY,
        "Candidate B cash should reflect only Candidate B order"
      )

      const candidateBHolding = candidateBAfterOwnOrder.portfolio.holdings.find(
        holding => holding.instrument_id === instrument.id
      )

      expect(
        candidateBHolding,
        "Candidate B should own only its purchased quantity"
      ).toBeDefined()

      expect(candidateBHolding?.quantity).toBe(CANDIDATE_B_QUANTITY)

      expect(
        candidateBAfterOwnOrder.orders.some(
          order => order.id === candidateBOrder.id
        ),
        "Candidate B order should exist in Candidate B history"
      ).toBe(true)

      expect(
        candidateBAfterOwnOrder.orders.some(
          order => order.id === candidateAOrder.id
        ),
        "Candidate B must not see Candidate A order"
      ).toBe(false)

      expect(
        candidateAAfterCandidateBOrder.orders.some(
          order => order.id === candidateBOrder.id
        ),
        "Candidate A must not see Candidate B order"
      ).toBe(false)
    }
  )
})
