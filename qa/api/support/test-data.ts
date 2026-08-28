import type {Instrument} from "../contracts/schemas"

const DEFAULT_TICKER = "DYCA"

export function getTestInstrument(
  instruments: readonly Instrument[],
  configuredTicker = process.env.QA_TICKER?.trim() || DEFAULT_TICKER
): Instrument {
  const ticker = configuredTicker.toUpperCase()

  const instrument = instruments.find(
    candidate => candidate.ticker.toUpperCase() === ticker
  )

  if (!instrument) {
    throw new Error(
      `Test instrument "${configuredTicker}" was not found in /instruments`
    )
  }

  if (instrument.last_price <= 0) {
    throw new Error(
      `Test instrument "${instrument.ticker}" must have a positive last_price`
    )
  }

  if (instrument.type.toUpperCase() === "MONEDA") {
    throw new Error(
      `Test instrument "${instrument.ticker}" must be tradeable as shares`
    )
  }

  return instrument
}
