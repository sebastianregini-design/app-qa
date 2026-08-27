import {expect} from "@wdio/globals"

import {withMobileEvidence} from "../../support/evidence"
import {resetMobileCandidateState} from "../../support/mobile-state"
import {
  dismissBottomSheet,
  getByAccessibilityLabel,
  hideKeyboardIfShown,
  openMarketsHome,
  tapAccessibilityLabel,
  waitForDescriptionContaining,
  waitForText,
} from "../../support/ui"

describe("[MOB-01] MARKET BUY critical journey", () => {
  it("buys DYCA from Search and reflects the position and order", async () => {
    await withMobileEvidence(
      {
        id: "MOB-01",
        title: "MARKET BUY critical journey",
        tags: ["P0", "SMOKE", "REGRESSION"],
      },
      async () => {
        await resetMobileCandidateState()
        await openMarketsHome()

        await tapAccessibilityLabel("Buscar", 15_000)

        const searchInput = await getByAccessibilityLabel("Buscar ticker")

        await searchInput.waitForDisplayed({
          timeout: 30_000,
        })

        await searchInput.setValue("DYC")

        const searchResult = await waitForDescriptionContaining("DYCA,", 15_000)

        await searchResult.click()

        await tapAccessibilityLabel("Comprar")
        await tapAccessibilityLabel("Market")
        await tapAccessibilityLabel("Acciones")

        const quantityInput = await getByAccessibilityLabel(
          "Cantidad de acciones"
        )

        await quantityInput.waitForDisplayed({
          timeout: 10_000,
        })

        await quantityInput.setValue("10")

        await hideKeyboardIfShown()

        await tapAccessibilityLabel("Enviar orden")

        await waitForText("Enviar otra orden", 15_000)

        await dismissBottomSheet()

        await tapAccessibilityLabel("Portafolio", 15_000)

        const positionRow = await waitForDescriptionContaining(
          "DYCA, cantidad 10,",
          15_000
        )

        await expect(positionRow).toBeDisplayed()

        await tapAccessibilityLabel("Órdenes", 15_000)

        const orderRow = await waitForDescriptionContaining("10 DYCA", 15_000)

        await expect(orderRow).toBeDisplayed()
      }
    )
  })
})
