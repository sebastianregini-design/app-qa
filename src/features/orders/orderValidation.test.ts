// @ts-expect-error This repo runs tests with Bun, but Bun test types are not configured for app compilation.
import {describe, expect, it} from "bun:test"

import {
  DEFAULT_ORDERS_FORM_STATE,
  createOrderPayloadFromFormValues,
  createOrdersFormSchema,
  getOrdersComputedQuantity,
  sanitizeOrdersDecimalInput,
  sanitizeOrdersIntegerInput,
  type OrdersFormValues,
} from "./orderValidation"
import type {OrdersInstrument} from "./types"

const instrument: OrdersInstrument = {
  id: 1,
  ticker: "DYCA",
  name: "Dycasa S.A.",
  type: "ACCIONES",
  lastPrice: 45.72,
}

const createFormValues = (
  values: Partial<OrdersFormValues>
): OrdersFormValues => ({
  ...DEFAULT_ORDERS_FORM_STATE,
  ...values,
})

const expectFieldValidationError = (
  values: OrdersFormValues,
  field: keyof OrdersFormValues
): void => {
  const result = createOrdersFormSchema(instrument).safeParse(values)

  expect(result.success).toBe(false)

  if (result.success) {
    throw new Error(`Expected validation to fail for field "${field}"`)
  }

  expect(result.error.issues.some(issue => issue.path[0] === field)).toBe(true)
}

describe("sanitizeOrdersIntegerInput", () => {
  it("keeps a decimal comma so fractional shares are not coerced", () => {
    expect(sanitizeOrdersIntegerInput("1,5")).toBe("1,5")
  })

  it("strips es-AR thousands separators", () => {
    expect(sanitizeOrdersIntegerInput("1.000")).toBe("1000")
  })

  it("keeps only the first decimal comma", () => {
    expect(sanitizeOrdersIntegerInput("1,5,0")).toBe("1,50")
  })

  it("strips letters", () => {
    expect(sanitizeOrdersIntegerInput("abc")).toBe("")
  })

  it("keeps an empty string empty", () => {
    expect(sanitizeOrdersIntegerInput("")).toBe("")
  })
})

describe("sanitizeOrdersDecimalInput", () => {
  it("normalizes es-AR thousands and decimal separators", () => {
    expect(sanitizeOrdersDecimalInput("1.000,50")).toBe("1000,50")
  })

  it("keeps a simple decimal comma", () => {
    expect(sanitizeOrdersDecimalInput("84,50")).toBe("84,50")
  })

  it("strips letters", () => {
    expect(sanitizeOrdersDecimalInput("abc")).toBe("")
  })

  it("keeps an empty string empty", () => {
    expect(sanitizeOrdersDecimalInput("")).toBe("")
  })

  it("keeps only the first decimal comma", () => {
    expect(sanitizeOrdersDecimalInput("1,00,5")).toBe("1,005")
  })
})

describe("getOrdersComputedQuantity", () => {
  it("floors an ARS amount to whole shares using last price", () => {
    const quantity = getOrdersComputedQuantity({
      formValues: createFormValues({
        amountText: "1000",
        quantityMode: "ARS",
      }),
      instrument,
    })

    expect(quantity).toBe(21)
  })

  it("returns one share when the ARS amount exactly matches last price", () => {
    const quantity = getOrdersComputedQuantity({
      formValues: createFormValues({
        amountText: "45,72",
        quantityMode: "ARS",
      }),
      instrument,
    })

    expect(quantity).toBe(1)
  })

  it("returns zero when the ARS amount cannot buy one share", () => {
    const quantity = getOrdersComputedQuantity({
      formValues: createFormValues({
        amountText: "45,71",
        quantityMode: "ARS",
      }),
      instrument,
    })

    expect(quantity).toBe(0)
  })
})

describe("createOrdersFormSchema", () => {
  it("rejects an ARS amount that cannot buy one share", () => {
    expectFieldValidationError(
      createFormValues({
        amountText: "45,71",
        quantityMode: "ARS",
      }),
      "amountText"
    )
  })

  it("rejects fractional share quantities", () => {
    expectFieldValidationError(
      createFormValues({
        quantityMode: "SHARES",
        quantityText: "1,5",
      }),
      "quantityText"
    )
  })

  it("requires a positive limit price for LIMIT orders", () => {
    expectFieldValidationError(
      createFormValues({
        limitPriceText: "",
        quantityMode: "SHARES",
        quantityText: "10",
        type: "LIMIT",
      }),
      "limitPriceText"
    )
  })
})

describe("createOrderPayloadFromFormValues", () => {
  it("builds an ARS LIMIT payload using last price for share conversion", () => {
    const payload = createOrderPayloadFromFormValues({
      instrument,
      values: createFormValues({
        amountText: "1000",
        limitPriceText: "36,57",
        quantityMode: "ARS",
        side: "BUY",
        type: "LIMIT",
      }),
    })

    expect(payload).toEqual({
      instrument_id: 1,
      price: 36.57,
      quantity: 21,
      side: "BUY",
      type: "LIMIT",
    })
  })
})
