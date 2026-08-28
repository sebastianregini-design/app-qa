const DEFAULT_API_BASE_URL = "https://dummy-api-topaz.vercel.app"
const DEFAULT_APP_PACKAGE = "com.cocos.trading"

const BUG_TIERS = ["off", "easy", "medium", "hard"] as const

type BugsTier = (typeof BUG_TIERS)[number]

const getRequiredEnvironmentVariable = (name: string): string => {
  const value = process.env[name]?.trim()

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }

  return value
}

const getBugsTier = (): BugsTier => {
  const value = process.env.EXPO_PUBLIC_BUGS_TIER?.trim() ?? "off"

  if (!BUG_TIERS.includes(value as BugsTier)) {
    throw new Error(`Unsupported EXPO_PUBLIC_BUGS_TIER: ${value}`)
  }

  return value as BugsTier
}

export const getMobileEnvironment = () => ({
  apiBaseUrl: process.env.EXPO_PUBLIC_API_URL?.trim() ?? DEFAULT_API_BASE_URL,
  appPackage: process.env.MOBILE_APP_PACKAGE?.trim() ?? DEFAULT_APP_PACKAGE,
  bugsTier: getBugsTier(),
  candidateId: getRequiredEnvironmentVariable("EXPO_PUBLIC_CANDIDATE_ID"),
})
