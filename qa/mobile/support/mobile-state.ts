import {getMobileEnvironment} from "./environment"

const isSuccessfulResetResponse = (value: unknown): value is {ok: true} =>
  typeof value === "object" &&
  value !== null &&
  "ok" in value &&
  value.ok === true

export const resetMobileCandidateState = async (): Promise<void> => {
  const environment = getMobileEnvironment()

  const response = await fetch(new URL("/reset", environment.apiBaseUrl), {
    method: "POST",
    headers: {
      "X-Candidate-Id": environment.candidateId,
      "X-Enable-Bugs": environment.bugsTier,
    },
    signal: AbortSignal.timeout(10_000),
  })

  const body: unknown = await response.json().catch(() => null)

  if (!response.ok || !isSuccessfulResetResponse(body)) {
    throw new Error(
      `Unable to reset mobile candidate state. HTTP ${response.status}`
    )
  }
}
