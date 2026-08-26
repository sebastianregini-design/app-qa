import {createRunId} from "./candidate-id"

const BUG_TIERS = ["off", "easy", "medium", "hard"] as const
const RUN_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/

export type BugTier = (typeof BUG_TIERS)[number]

export type ExecutionContext = Readonly<{
  runId: string
  bugsTier: BugTier
  startedAt: string
}>

function isBugTier(value: string): value is BugTier {
  return (BUG_TIERS as readonly string[]).includes(value)
}

function resolveRunId(now: Date): string {
  const configuredRunId = process.env.QA_RUN_ID?.trim()

  if (!configuredRunId) {
    return createRunId(now)
  }

  if (!RUN_ID_PATTERN.test(configuredRunId)) {
    throw new Error(
      "QA_RUN_ID must contain only letters, numbers, dots, underscores or hyphens and be at most 80 characters"
    )
  }

  return configuredRunId
}

export function resolveBugsTier(
  value = process.env.QA_BUGS_TIER ?? process.env.EXPO_PUBLIC_BUGS_TIER ?? "off"
): BugTier {
  const normalizedValue = value.trim().toLowerCase()

  if (!isBugTier(normalizedValue)) {
    throw new Error(
      `Invalid bugs tier "${value}". Expected one of: ${BUG_TIERS.join(", ")}`
    )
  }

  return normalizedValue
}

export function createExecutionContext(now = new Date()): ExecutionContext {
  return {
    runId: resolveRunId(now),
    bugsTier: resolveBugsTier(),
    startedAt: now.toISOString(),
  }
}
