import {defineConfig} from "@playwright/test"

import {createExecutionContext} from "./support/execution-context"
import {getRunReportPaths} from "./support/report-paths"

const executionContext = createExecutionContext()

// Propagate a single execution identity to every Playwright worker.
process.env.QA_RUN_ID = executionContext.runId
process.env.QA_BUGS_TIER = executionContext.bugsTier

const baseURL =
  process.env.QA_API_BASE_URL ??
  process.env.EXPO_PUBLIC_API_URL ??
  "https://dummy-api-topaz.vercel.app"

const reportPaths = getRunReportPaths(executionContext.runId)

export default defineConfig({
  testDir: "./tests",

  fullyParallel: true,

  forbidOnly: Boolean(process.env.CI),

  retries: process.env.CI ? 1 : 0,

  timeout: 15_000,

  expect: {
    timeout: 5_000,
  },

  metadata: {
    runId: executionContext.runId,
    bugsTier: executionContext.bugsTier,
    startedAt: executionContext.startedAt,
  },

  use: {
    baseURL,
  },

  outputDir: reportPaths.testResults,

  reporter: [
    ["list"],
    [
      "html",
      {
        outputFolder: reportPaths.html,
        open: "never",
      },
    ],
    [
      "junit",
      {
        outputFile: `${reportPaths.junit}/results.xml`,
      },
    ],
  ],
})
