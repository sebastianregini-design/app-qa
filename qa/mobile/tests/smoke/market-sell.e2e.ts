import {expect} from "@wdio/globals"

import {withMobileEvidence} from "../../support/evidence"
import {
  createMobileMarketOrder,
  resetMobileCandidateState,
} from "../../support/mobile-state"
import {
  dismissBottomSheet,
  getByAccessibilityLabel,
  hideKeyboardIfShown,
  openMarketsHome,
  tapAccessibilityLabel,
  waitForDescriptionContaining,
  waitForText,
} from "../../support/ui"

const DYCA_INSTRUMENT_ID = 1

const INITIAL_QUANTITY = 10
const SELL_QUANTITY = 4

const EXPECTED_REMAINING_QUANTITY = INITIAL_QUANTITY - SELL_QUANTITY

describe("[MOB-02] Partial MARKET SELL critical journey", () => {
  it("partially sells DYCA and reflects the remaining position and order", async () => {
    await withMobileEvidence(
      {
        id: "MOB-02",
        title: "Partial MARKET SELL critical journey",
        tags: ["P0", "REGRESSION"],
      },
      async () => {
        /*
         * Arrange
         *
         * MOB-02 is independent from MOB-01.
         * The position required for selling is seeded via API.
         */
        await resetMobileCandidateState()

        await createMobileMarketOrder({
          instrumentId: DYCA_INSTRUMENT_ID,
          side: "BUY",
          quantity: INITIAL_QUANTITY,
        })

        /*
         * Start from a deterministic tab state.
         */
        await openMarketsHome()

        /*
         * Reuse the same proven ticket-entry path as MOB-01:
         *
         * Search → DYCA result → trading ticket.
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
         * Search result opens the trading ticket directly.
         */
        await waitForText("Nueva orden", 15_000)

        /*
         * MOB-01 uses BUY.
         * MOB-02 exercises the same UI integration using SELL.
         */
        await tapAccessibilityLabel("Vender", 15_000)

        await tapAccessibilityLabel("Market", 15_000)

        await tapAccessibilityLabel("Acciones", 15_000)

        /*
         * Sell four shares.
         */
        const quantityInput = await getByAccessibilityLabel(
          "Cantidad de acciones"
        )

        await quantityInput.waitForDisplayed({
          timeout: 10_000,
        })

        await quantityInput.setValue(String(SELL_QUANTITY))

        await hideKeyboardIfShown()

        /*
         * Submit the MARKET SELL.
         */
        await tapAccessibilityLabel("Enviar orden", 15_000)

        await waitForText("Enviar otra orden", 15_000)

        /*
         * Reuse the exact same bottom-sheet closing mechanism
         * already proven by MOB-01.
         */
        await dismissBottomSheet()

        /*
         * Because the ticket was opened from Search, closing it
         * returns to the tab navigation directly.
         *
         * No instrument-detail back navigation is required.
         */
        await tapAccessibilityLabel("Portafolio", 15_000)

        /*
         * Postcondition:
         *
         * 10 initial shares - 4 sold = 6 remaining.
         */
        const remainingPosition = await waitForDescriptionContaining(
          `DYCA, cantidad ${EXPECTED_REMAINING_QUANTITY},`,
          15_000
        )

        await expect(remainingPosition).toBeDisplayed()

        /*
         * Validate that the SELL is observable in Orders.
         */
        await tapAccessibilityLabel("Órdenes", 15_000)

        const sellOrder = await waitForDescriptionContaining(
          `${SELL_QUANTITY} DYCA`,
          15_000
        )

        await expect(sellOrder).toBeDisplayed()
      }
    )
  })
})
