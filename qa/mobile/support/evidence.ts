import {browser} from "@wdio/globals"

import {mkdirSync, writeFileSync} from "node:fs"
import path from "node:path"
import {pathToFileURL} from "node:url"

import {getMobileEnvironment} from "./environment"
import {
  printMobileScenarioResult,
  printMobileScenarioStart,
  type MobileArtifactLinks,
  type MobileScenario,
  type MobileStatus,
} from "./mobile-console"

const createRunId = (): string =>
  new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z")

const MOBILE_RUN_ID = process.env.QA_MOBILE_RUN_ID ?? createRunId()

process.env.QA_MOBILE_RUN_ID = MOBILE_RUN_ID

const repoRoot = process.cwd()

const getEvidenceDirectory = (scenarioId: string): string =>
  path.join(
    repoRoot,
    "qa",
    "reports",
    "mobile",
    MOBILE_RUN_ID,
    "evidence",
    scenarioId
  )

const toError = (error: unknown): Error => {
  if (error instanceof Error) {
    return error
  }

  return new Error(String(error))
}

const toFileUrl = (filePath: string): string => pathToFileURL(filePath).href

export const withMobileEvidence = async (
  scenario: MobileScenario,
  testBody: () => Promise<void>
): Promise<void> => {
  const environment = getMobileEnvironment()

  const evidenceDirectory = getEvidenceDirectory(scenario.id)

  mkdirSync(evidenceDirectory, {
    recursive: true,
  })

  const videoPath = path.join(evidenceDirectory, "journey.mp4")

  const screenshotPath = path.join(evidenceDirectory, "final-screen.png")

  const pageSourcePath = path.join(evidenceDirectory, "page-source.xml")

  const metadataPath = path.join(evidenceDirectory, "evidence.json")

  const artifacts: MobileArtifactLinks = {}

  const startedAt = new Date()
  const startedAtMs = Date.now()

  let testError: Error | undefined
  const evidenceErrors: Error[] = []
  let recordingStarted = false

  printMobileScenarioStart(scenario)

  try {
    await browser.startRecordingScreen()
    recordingStarted = true

    await testBody()
  } catch (error) {
    testError = toError(error)
  }

  try {
    await browser.saveScreenshot(screenshotPath)

    artifacts.screenshot = toFileUrl(screenshotPath)
  } catch (error) {
    evidenceErrors.push(
      new Error(`Unable to capture final screenshot: ${toError(error).message}`)
    )
  }

  try {
    const pageSource = await browser.getPageSource()

    writeFileSync(pageSourcePath, pageSource, "utf8")

    artifacts.pageSource = toFileUrl(pageSourcePath)
  } catch (error) {
    evidenceErrors.push(
      new Error(`Unable to capture page source: ${toError(error).message}`)
    )
  }

  if (recordingStarted) {
    try {
      const recording = await browser.stopRecordingScreen()

      const videoBuffer = Buffer.from(recording, "base64")

      if (videoBuffer.length === 0) {
        throw new Error("Appium returned an empty recording")
      }

      writeFileSync(videoPath, videoBuffer)

      artifacts.video = toFileUrl(videoPath)
    } catch (error) {
      evidenceErrors.push(
        new Error(`Unable to save video evidence: ${toError(error).message}`)
      )
    }
  }

  const completedAt = new Date()
  const durationMs = Date.now() - startedAtMs

  const finalError = testError ?? evidenceErrors[0]

  const status: MobileStatus = finalError ? "FAIL" : "PASS"

  const metadata = {
    schemaVersion: 2,
    runId: MOBILE_RUN_ID,
    scenario: {
      id: scenario.id,
      title: scenario.title,
      tags: scenario.tags ?? [],
    },
    status,
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    durationMs,
    environment: {
      appPackage: environment.appPackage,
      bugsTier: environment.bugsTier,
      candidateId: environment.candidateId,
      apiBaseUrl: environment.apiBaseUrl,
    },
    artifacts: {
      video: artifacts.video ?? null,
      screenshot: artifacts.screenshot ?? null,
      pageSource: artifacts.pageSource ?? null,
    },
    error: finalError?.message ?? null,
    evidenceErrors: evidenceErrors.map(error => error.message),
  }

  try {
    writeFileSync(
      metadataPath,
      `${JSON.stringify(metadata, null, 2)}\n`,
      "utf8"
    )

    artifacts.metadata = toFileUrl(metadataPath)
  } catch (error) {
    evidenceErrors.push(
      new Error(`Unable to write evidence metadata: ${toError(error).message}`)
    )
  }

  const evidenceFailure = evidenceErrors[0]

  const resultError = testError ?? evidenceFailure

  printMobileScenarioResult({
    scenario,
    status: resultError ? "FAIL" : "PASS",
    durationMs,
    bugsTier: environment.bugsTier,
    candidateId: environment.candidateId,
    artifacts,
    error: resultError?.message,
  })

  if (testError) {
    throw testError
  }

  if (evidenceFailure) {
    throw evidenceFailure
  }
}
