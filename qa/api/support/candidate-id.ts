import {createHash, randomBytes} from "node:crypto"

const DEFAULT_PREFIX = "cocos-qa"

type CandidateIdOptions = {
  runId: string
  workerIndex: number
  scenarioId: string
  testId: string
  prefix?: string
}

function slug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function shortHash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 6)
}

export function createRunId(now = new Date()): string {
  const timestamp = now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z")

  const entropy = randomBytes(3).toString("hex")

  return `${timestamp}-${entropy}`
}

export function createCandidateId({
  runId,
  workerIndex,
  scenarioId,
  testId,
  prefix = process.env.QA_CANDIDATE_PREFIX ?? DEFAULT_PREFIX,
}: CandidateIdOptions): string {
  if (!runId.trim()) {
    throw new Error("runId is required")
  }

  if (!Number.isInteger(workerIndex) || workerIndex < 0) {
    throw new Error("workerIndex must be a non-negative integer")
  }

  if (!scenarioId.trim()) {
    throw new Error("scenarioId is required")
  }

  if (!testId.trim()) {
    throw new Error("testId is required")
  }

  const normalizedPrefix = slug(prefix)
  const normalizedRunId = slug(runId)
  const normalizedScenarioId = slug(scenarioId)

  if (!normalizedPrefix) {
    throw new Error(
      "candidate prefix must contain at least one alphanumeric character"
    )
  }

  return [
    normalizedPrefix,
    normalizedRunId,
    `w${workerIndex}`,
    normalizedScenarioId,
    shortHash(testId),
  ].join("-")
}
