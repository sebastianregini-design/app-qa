import {expect} from "@wdio/globals"

import {withMobileEvidence} from "../../support/evidence"
import {
  getMobileOrders,
  resetMobileCandidateState,
} from "../../support/mobile-state"
import {
  getByAccessibilityLabel,
  hideKeyboardIfShown,
  openMarketsHome,
  tapAccessibilityLabel,
  waitForDescriptionContaining,
  waitForText,
} from "../../support/ui"

const INSUFFICIENT_BUY_QUANTITY = 100_000

describe("[MOB-03] Insufficient cash BUY rejection", () => {
  it("rejects the BUY and does not persist a successful order", async () => {
    await withMobileEvidence(
      {
        id: "MOB-03",
        title: "Insufficient cash BUY rejection",
        tags: ["P0", "REGRESSION", "NEGATIVE"],
      },
      async () => {
        /*
         * Arrange
         *
         * Fresh candidate:
         * - initial cash
         * - no holdings
         * - no previous orders
         */
        await resetMobileCandidateState()

        const baselineOrders = await getMobileOrders()

        expect(baselineOrders).toHaveLength(0)

        await openMarketsHome()

        /*
         * Reuse the exact same stable entry path
         * proven by MOB-01 and MOB-02.
         *
         * Search → DYCA → trading ticket.
         */
        await tapAccessibilityLabel("Buscar", 15_000)

        const searchInput = await getByAccessibilityLabel("Buscar ticker")

        await searchInput.waitForDisplayed({
          timeout: 15_000,
        })

        await searchInput.setValue("DYC")

        const dycaResult = await waitForDescriptionContaining(
          "DYCA, Dycasa S.A.",
          15_000
        )

        await expect(dycaResult).toBeDisplayed()

        await dycaResult.click()

        /*
         * Search result opens the ticket
         * directly.
         */
        await waitForText("Nueva orden", 15_000)

        /*
         * Configure:
         *
         * BUY / MARKET / SHARES
         */
        await tapAccessibilityLabel("Comprar", 15_000)

        await tapAccessibilityLabel("Market", 15_000)

        await tapAccessibilityLabel("Acciones", 15_000)

        /*
         * Use a syntactically valid positive
         * integer whose notional clearly exceeds
         * the available cash.
         */
        const quantityInput = await getByAccessibilityLabel(
          "Cantidad de acciones"
        )

        await quantityInput.waitForDisplayed({
          timeout: 10_000,
        })

        await quantityInput.setValue(String(INSUFFICIENT_BUY_QUANTITY))

        await hideKeyboardIfShown()

        /*
         * Act
         *
         * Submit the BUY attempt.
         */
        await tapAccessibilityLabel("Enviar orden", 15_000)

        /*
         * The sonner-native error toast is visible
         * to the user and captured by video evidence,
         * but it is not exposed in UiAutomator's
         * accessibility tree.
         *
         * Therefore the automated assertions focus
         * on observable state and persistence.
         *
         * This first API read also gives the UI request
         * cycle time to settle without an arbitrary sleep.
         */
        const firstOrdersSnapshot = await getMobileOrders()

        expect(firstOrdersSnapshot).toHaveLength(0)

        /*
         * After the rejected request, the ticket must
         * remain in its order-entry state.
         */
        await waitForText("Nueva orden", 15_000)

        const submitButton = await getByAccessibilityLabel("Enviar orden")

        await submitButton.waitForDisplayed({
          timeout: 15_000,
        })

        await expect(submitButton).toBeEnabled()

        /*
         * A successful order would transition the
         * ticket into the result state and expose
         * "Enviar otra orden".
         */
        const successfulOrderAction =
          await getByAccessibilityLabel("Enviar otra orden")

        expect(await successfulOrderAction.isExisting()).toBe(false)

        /*
         * Backend postcondition:
         *
         * confirm once more after the UI has settled
         * that the rejected BUY was not persisted.
         */
        const confirmedOrders = await getMobileOrders()

        expect(confirmedOrders).toHaveLength(0)
      }
    )
  })
})
