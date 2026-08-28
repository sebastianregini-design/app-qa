import {$, browser} from "@wdio/globals"

const APP_START_TIMEOUT_MS = 60_000
const MARKETS_READY_TEXT = "Acciones argentinas en pesos, listas para operar."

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

  await element.waitForDisplayed({
    timeout,
  })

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

  await element.waitForDisplayed({
    timeout,
  })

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

  await element.waitForDisplayed({
    timeout,
  })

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

const isAccessibilityLabelDisplayed = async (
  label: string
): Promise<boolean> => {
  try {
    const element = await getByAccessibilityLabel(label)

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

  /*
   * The content inside the trading ticket changes after
   * submitting an order. Therefore, texts such as
   * "Nueva orden" cannot be used to determine whether
   * the bottom sheet itself has finished closing.
   *
   * Wait for the actual sheet accessibility elements
   * to disappear before interacting with the screen
   * underneath it.
   */
  await browser.waitUntil(
    async () => {
      const handleVisible = await isAccessibilityLabelDisplayed(
        "Bottom sheet handle"
      )

      const backdropVisible = await isAccessibilityLabelDisplayed(
        "Bottom sheet backdrop"
      )

      return !handleVisible && !backdropVisible
    },
    {
      timeout: 15_000,
      interval: 250,
      timeoutMsg: "Bottom sheet did not fully close",
    }
  )
}

export const dismissBottomSheetIfPresent = async (): Promise<void> => {
  const handleVisible = await isAccessibilityLabelDisplayed(
    "Bottom sheet handle"
  )

  if (!handleVisible) {
    return
  }

  await dismissBottomSheet()
}

export const openMarketsHome = async (): Promise<void> => {
  /*
   * With noReset=true, Appium may start a new test while
   * the application is still on the route left by the
   * previous execution.
   *
   * Wait until we can identify one of the known app
   * states before attempting recovery.
   */
  await browser.waitUntil(
    async () =>
      (await isAccessibilityLabelDisplayed("Mercados")) ||
      (await isAccessibilityLabelDisplayed("Volver a mercados")) ||
      (await isAccessibilityLabelDisplayed("Volver al portafolio")) ||
      (await isAccessibilityLabelDisplayed("Bottom sheet handle")),
    {
      timeout: APP_START_TIMEOUT_MS,
      interval: 500,
      timeoutMsg: "Application did not reach a known navigation state",
    }
  )

  /*
   * A previous execution may have left a trading ticket
   * open. Close it completely before navigating.
   */
  await dismissBottomSheetIfPresent()

  /*
   * Recover from a global instrument-detail route.
   */
  if (await isAccessibilityLabelDisplayed("Volver a mercados")) {
    await tapAccessibilityLabel("Volver a mercados", 15_000)
  }

  /*
   * Recover from a portfolio-detail route.
   */
  if (await isAccessibilityLabelDisplayed("Volver al portafolio")) {
    await tapAccessibilityLabel("Volver al portafolio", 15_000)
  }

  /*
   * Navigate explicitly instead of assuming that finding
   * the word "Mercados" means the Markets tab is active.
   */
  const marketsTab = await waitForAccessibilityLabel(
    "Mercados",
    APP_START_TIMEOUT_MS
  )

  await marketsTab.click()

  /*
   * This copy belongs to the Markets screen itself and
   * therefore acts as the route postcondition.
   */
  await waitForText(MARKETS_READY_TEXT, 15_000)
}
