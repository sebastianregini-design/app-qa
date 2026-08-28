import {createHash} from "node:crypto"

const SCENARIO_ID_PATTERN = /^\[(API-\d{2})\]\s+/

export type TestIdentity = Readonly<{
  scenarioId: string
  executionKey: string
}>

function shortHash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 8)
}

export function createTestIdentity(
  title: string,
  playwrightTestId: string,
  retry: number
): TestIdentity {
  const match = title.match(SCENARIO_ID_PATTERN)

  if (!match) {
    throw new Error(
      `API test title must start with a scenario ID such as "[API-04]": ${title}`
    )
  }

  if (!playwrightTestId.trim()) {
    throw new Error("Playwright test ID is required")
  }

  const scenarioId = match[1]
  const uniqueSource = `${playwrightTestId}|retry:${retry}`

  return {
    scenarioId,
    executionKey: `${scenarioId.toLowerCase()}-${shortHash(uniqueSource)}-r${retry}`,
  }
}
