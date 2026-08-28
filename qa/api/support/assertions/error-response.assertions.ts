import {expect} from "@playwright/test"

import {errorResponseSchema} from "../../contracts/schemas"
import type {ApiResponse} from "../api-client"

type ExpectedApiError = Readonly<{
  status: number
  messageIncludes: readonly string[]
}>

export function expectApiErrorResponse(
  response: ApiResponse,
  {status, messageIncludes}: ExpectedApiError
): void {
  expect(
    response.status,
    `API error response should return HTTP ${status}`
  ).toBe(status)

  expect(
    response.ok,
    "API error response must not be reported as successful"
  ).toBe(false)

  const body = errorResponseSchema.parse(response.body)

  for (const fragment of messageIncludes) {
    expect(body.error, `Error message should contain "${fragment}"`).toContain(
      fragment
    )
  }
}
