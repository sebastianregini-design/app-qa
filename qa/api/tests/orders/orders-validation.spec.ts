import {instrumentsResponseSchema} from "../../contracts/schemas"
import type {Instrument} from "../../contracts/schemas"
import {
  captureAccountState,
  expectAccountStateUnchanged,
  type AccountState,
} from "../../support/assertions/account-state.assertions"
import {expectApiErrorResponse} from "../../support/assertions/error-response.assertions"
import {expect, test} from "../../support/fixtures"
import {getTestInstrument} from "../../support/test-data"

type InvalidOrderCase = Readonly<{
  title: string
  buildPayload: (
    instrument: Instrument,
    state: AccountState
  ) => Record<string, unknown>
}>

const invalidOrderCases: readonly InvalidOrderCase[] = [
  {
    title: "quantity equal to zero is rejected without mutating state",
    buildPayload: instrument => ({
      instrument_id: instrument.id,
      side: "BUY",
      type: "MARKET",
      quantity: 0,
    }),
  },
  {
    title: "negative quantity is rejected without mutating state",
    buildPayload: instrument => ({
      instrument_id: instrument.id,
      side: "BUY",
      type: "MARKET",
      quantity: -1,
    }),
  },
  {
    title: "fractional quantity is rejected without mutating state",
    buildPayload: instrument => ({
      instrument_id: instrument.id,
      side: "BUY",
      type: "MARKET",
      quantity: 1.5,
    }),
  },
  {
    title: "unsupported side is rejected without mutating state",
    buildPayload: instrument => ({
      instrument_id: instrument.id,
      side: "HOLD",
      type: "MARKET",
      quantity: 1,
    }),
  },
  {
    title: "unsupported order type is rejected without mutating state",
    buildPayload: instrument => ({
      instrument_id: instrument.id,
      side: "BUY",
      type: "STOP",
      quantity: 1,
    }),
  },
  {
    title: "LIMIT without price is rejected without mutating state",
    buildPayload: instrument => ({
      instrument_id: instrument.id,
      side: "BUY",
      type: "LIMIT",
      quantity: 1,
    }),
  },
  {
    title: "BUY without sufficient cash is rejected without mutating state",
    buildPayload: (instrument, state) => ({
      instrument_id: instrument.id,
      side: "BUY",
      type: "MARKET",
      quantity: Math.floor(state.portfolio.cash / instrument.last_price) + 1,
    }),
  },
  {
    title: "SELL without holdings is rejected without mutating state",
    buildPayload: instrument => ({
      instrument_id: instrument.id,
      side: "SELL",
      type: "MARKET",
      quantity: 1,
    }),
  },
]

test.describe("[API-06] Invalid orders", () => {
  for (const invalidOrderCase of invalidOrderCases) {
    test(
      `[API-06] ${invalidOrderCase.title}`,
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

        expect(
          instrument.last_price,
          "Test instrument should have a positive price"
        ).toBeGreaterThan(0)

        const before = await captureAccountState(cleanApi)

        const response = await cleanApi.raw({
          method: "POST",
          path: "/orders",
          data: invalidOrderCase.buildPayload(instrument, before),
        })

        expectApiErrorResponse(response, {
          status: 400,
          messageIncludes: [],
        })

        const after = await captureAccountState(cleanApi)

        expectAccountStateUnchanged(before, after)
      }
    )
  }
})
