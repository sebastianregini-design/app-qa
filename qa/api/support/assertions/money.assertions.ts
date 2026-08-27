import {expect} from "@playwright/test"

function toCents(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error(`Money value must be finite. Received: ${value}`)
  }

  return Math.round((value + Number.EPSILON) * 100)
}

export function expectMoney(
  actual: number,
  expected: number,
  message: string
): void {
  expect(toCents(actual), message).toBe(toCents(expected))
}
