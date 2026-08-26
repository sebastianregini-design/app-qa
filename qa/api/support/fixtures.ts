import {test as base} from "@playwright/test"
import path from "node:path"

import {TradingApiClient} from "./api-client"
import {createCandidateId} from "./candidate-id"
import {EvidenceRecorder} from "./evidence-recorder"
import {resolveBugsTier} from "./execution-context"
import {getRunReportPaths} from "./report-paths"
import {createTestIdentity, type TestIdentity} from "./test-identity"

type ApiFixtures = {
  api: TradingApiClient
  candidateId: string
  cleanApi: TradingApiClient
  evidenceRecorder: EvidenceRecorder
  testIdentity: TestIdentity
}

function requireRunId(): string {
  const runId = process.env.QA_RUN_ID?.trim()

  if (!runId) {
    throw new Error(
      "QA_RUN_ID is missing. Run the suite through playwright.config.ts"
    )
  }

  return runId
}

export const test = base.extend<ApiFixtures>({
  testIdentity: async ({request: _request}, provide, testInfo) => {
    const identity = createTestIdentity(
      testInfo.title,
      testInfo.titlePath,
      testInfo.retry
    )

    await provide(identity)
  },

  candidateId: async ({testIdentity}, provide, testInfo) => {
    const candidateId = createCandidateId({
      runId: requireRunId(),
      workerIndex: testInfo.workerIndex,
      scenarioId: testIdentity.scenarioId,
      testId: testIdentity.executionKey,
    })

    await provide(candidateId)
  },

  evidenceRecorder: [
    async ({candidateId, testIdentity}, provide, testInfo) => {
      const runId = requireRunId()
      const reportPaths = getRunReportPaths(runId)
      const startedAtMs = Date.now()

      const recorder = new EvidenceRecorder(
        {
          scenarioId: testIdentity.scenarioId,
          title: testInfo.title,
          tags: testInfo.tags,
        },
        {
          runId,
          bugsTier: resolveBugsTier(),
          candidateId,
          workerIndex: testInfo.workerIndex,
        }
      )

      await provide(recorder)

      for (const error of testInfo.errors) {
        recorder.recordError(error)
      }

      const evidencePath = path.join(
        reportPaths.evidence,
        testIdentity.executionKey,
        "evidence.json"
      )

      const writtenPath = await recorder.write(evidencePath, {
        status: testInfo.status ?? "failed",
        durationMs: Date.now() - startedAtMs,
      })

      await testInfo.attach("evidence", {
        path: writtenPath,
        contentType: "application/json",
      })
    },
    {auto: true},
  ],

  api: async ({request, candidateId, evidenceRecorder}, provide) => {
    const api = new TradingApiClient({
      request,
      candidateId,
      bugsTier: resolveBugsTier(),
      recorder: evidenceRecorder,
    })

    await provide(api)
  },

  cleanApi: async ({api}, provide) => {
    const resetResponse = await api.reset()

    if (resetResponse.status !== 200) {
      throw new Error(
        `Test setup failed: POST /reset returned HTTP ${resetResponse.status}`
      )
    }

    await provide(api)
  },
})

export {expect} from "@playwright/test"
