import {instrumentsResponseSchema} from "../../contracts/schemas"
import {expect, test} from "../../support/fixtures"
import {getTestInstrument} from "../../support/test-data"

test.describe("[API-03] Instrument discovery", () => {
  test(
    "[API-03] Instruments exposes a valid and unambiguous catalog",
    {
      tag: ["@api", "@p1", "@regression"],
    },
    async ({api}) => {
      const response = await api.getInstruments()

      expect(response.status, "GET /instruments should return HTTP 200").toBe(
        200
      )

      const instruments = instrumentsResponseSchema.parse(response.body)

      expect(
        instruments.length,
        "Instrument catalog should not be empty"
      ).toBeGreaterThan(0)

      const instrumentIds = instruments.map(instrument => instrument.id)

      expect(
        new Set(instrumentIds).size,
        "Instrument IDs should be unique"
      ).toBe(instruments.length)

      const tickers = instruments.map(instrument =>
        instrument.ticker.toUpperCase()
      )

      expect(new Set(tickers).size, "Instrument tickers should be unique").toBe(
        instruments.length
      )

      const testInstrument = getTestInstrument(instruments)

      expect(
        testInstrument.last_price,
        "Configured test instrument should have a positive last price"
      ).toBeGreaterThan(0)
    }
  )

  test(
    "[API-03] Search returns data consistent with the instrument catalog",
    {
      tag: ["@api", "@p1", "@regression"],
    },
    async ({api}) => {
      const instrumentsResponse = await api.getInstruments()

      expect(
        instrumentsResponse.status,
        "GET /instruments should return HTTP 200"
      ).toBe(200)

      const instruments = instrumentsResponseSchema.parse(
        instrumentsResponse.body
      )

      const instrument = getTestInstrument(instruments)

      const searchQuery = instrument.ticker.slice(
        0,
        Math.min(3, instrument.ticker.length)
      )

      const searchResponse = await api.search(searchQuery)

      expect(
        searchResponse.status,
        `GET /search should return HTTP 200 for "${searchQuery}"`
      ).toBe(200)

      const searchResults = instrumentsResponseSchema.parse(searchResponse.body)

      expect(
        searchResults.length,
        `Search for "${searchQuery}" should return at least one result`
      ).toBeGreaterThan(0)

      const matchingInstrument = searchResults.find(
        result => result.id === instrument.id
      )

      expect(
        matchingInstrument,
        `Search for "${searchQuery}" should include ${instrument.ticker}`
      ).toBeDefined()

      expect(
        matchingInstrument,
        "Search result should remain consistent with /instruments"
      ).toEqual(instrument)
    }
  )
})
