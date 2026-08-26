import path from "node:path"

export type RunReportPaths = Readonly<{
  root: string
  evidence: string
  html: string
  junit: string
  testResults: string
}>

export function getRunReportPaths(runId: string): RunReportPaths {
  if (!runId.trim()) {
    throw new Error("runId is required to build report paths")
  }

  const root = path.resolve(__dirname, "../../reports", runId)

  return {
    root,
    evidence: path.join(root, "evidence"),
    html: path.join(root, "html"),
    junit: path.join(root, "junit"),
    testResults: path.join(root, "test-results"),
  }
}
