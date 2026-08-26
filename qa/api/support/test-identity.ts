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
  titlePath: readonly string[],
  retry: number
): TestIdentity {
  const match = title.match(SCENARIO_ID_PATTERN)

  if (!match) {
    throw new Error(
      `API test title must start with a scenario ID such as "[API-04]": ${title}`
    )
  }

  const scenarioId = match[1]
  const uniqueSource = `${titlePath.join(" > ")}|retry:${retry}`

  return {
    scenarioId,
    executionKey: `${scenarioId.toLowerCase()}-${shortHash(uniqueSource)}-r${retry}`,
  }
}
