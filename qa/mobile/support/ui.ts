import {$, browser} from "@wdio/globals"

const APP_START_TIMEOUT_MS = 60_000

const escapeUiSelectorValue = (value: string): string =>
  value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')

export const getByText = (text: string) =>
  $(`android=new UiSelector().text("${escapeUiSelectorValue(text)}")`)

export const getByAccessibilityLabel = (label: string) => $(`~${label}`)

export const getByDescriptionContaining = (value: string) =>
  $(
    `android=new UiSelector().descriptionContains("${escapeUiSelectorValue(value)}")`
  )

export const waitForText = async (text: string, timeout = 10_000) => {
  const element = await getByText(text)

  await element.waitForDisplayed({timeout})

  return element
}

export const tapText = async (
  text: string,
  timeout = 10_000
): Promise<void> => {
  const element = await waitForText(text, timeout)

  await element.click()
}

export const waitForAccessibilityLabel = async (
  label: string,
  timeout = 10_000
) => {
  const element = await getByAccessibilityLabel(label)

  await element.waitForDisplayed({timeout})

  return element
}

export const tapAccessibilityLabel = async (
  label: string,
  timeout = 10_000
): Promise<void> => {
  const element = await waitForAccessibilityLabel(label, timeout)

  await element.click()
}

export const waitForDescriptionContaining = async (
  value: string,
  timeout = 10_000
) => {
  const element = await getByDescriptionContaining(value)

  await element.waitForDisplayed({timeout})

  return element
}

export const hideKeyboardIfShown = async (): Promise<void> => {
  if (await browser.isKeyboardShown()) {
    await browser.hideKeyboard()
  }
}

const isStaleElementError = (error: unknown): boolean =>
  error instanceof Error &&
  error.message.toLowerCase().includes("stale element")

const isTextDisplayed = async (text: string): Promise<boolean> => {
  try {
    const element = await getByText(text)

    if (!(await element.isExisting())) {
      return false
    }

    return await element.isDisplayed()
  } catch (error) {
    if (isStaleElementError(error)) {
      return false
    }

    throw error
  }
}

export const dismissBottomSheet = async (): Promise<void> => {
  const handle = await waitForAccessibilityLabel("Bottom sheet handle", 10_000)

  const {width, height} = await browser.getWindowSize()

  await browser.execute("mobile: dragGesture", {
    elementId: handle.elementId,
    endX: Math.round(width / 2),
    endY: Math.round(height * 0.95),
    speed: 1500,
  })

  await browser.waitUntil(async () => !(await isTextDisplayed("Nueva orden")), {
    timeout: 10_000,
    interval: 250,
    timeoutMsg: 'Bottom sheet did not close: "Nueva orden" remained visible',
  })
}

export const dismissBottomSheetIfPresent = async (): Promise<void> => {
  if (!(await isTextDisplayed("Nueva orden"))) {
    return
  }

  await dismissBottomSheet()
}

export const openMarketsHome = async (): Promise<void> => {
  const marketsTab = await waitForAccessibilityLabel(
    "Mercados",
    APP_START_TIMEOUT_MS
  )

  await dismissBottomSheetIfPresent()

  const marketsTitle = await getByText("Mercados")

  if (await marketsTitle.isDisplayed()) {
    return
  }

  await marketsTab.click()

  await marketsTitle.waitForDisplayed({
    timeout: 15_000,
  })
}
