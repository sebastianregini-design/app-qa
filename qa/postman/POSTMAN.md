# Cocos QA Challenge - Postman

## Import

Import both files into Postman:

- `Cocos-QA-Challenge.postman_collection.json`
- `Cocos-QA-Local.postman_environment.json`

Select the environment **Cocos QA - Local Exploration**.

## Recommended execution order

1. Keep `bugsTier=off`.
2. Run `01 - API Reference` request-by-request to inspect contracts.
3. Run `02 - Golden Flow - MARKET` as a folder for a deterministic stateful flow.
4. Run `03 - Flow - LIMIT BUY Reservation` and `04 - Flow - LIMIT SELL Reservation`.
   LIMIT creation is deterministic (`PENDING`), but later resolution is intentionally non-deterministic.
5. Run `05 - Negative & Contract`.
6. Run `06 - Candidate Isolation`.
7. Only after the golden path is understood, repeat with `bugsTier=easy`, `medium`, and `hard`.

## Variables

- `baseUrl`: API base URL.
- `candidateId`: primary isolated account.
- `altCandidateId`: secondary account used for tenant isolation checks.
- `bugsTier`: `off|easy|medium|hard`.
- `ticker`: instrument to use in flows; `GET Instruments` resolves its `instrumentId`.
- `searchQuery`: search text.
- `marketBuyQty`, `marketSellQty`: MARKET flow quantities.
- `limitQty`, `limitBuyPrice`, `limitSellPrice`: LIMIT flow data.

Runtime variables such as `instrumentId`, `lastPrice`, `orderId`, and `initialCash`
are captured automatically by test scripts.

## Design notes

This collection is exploratory support, not the primary automated suite.
Business assertions are included where the requirement is deterministic.
LIMIT follow-up checks avoid flaky assumptions and branch on the current state.
Negative business tests accept either a 4xx rejection or a persisted `REJECTED`
order, but never a `FILLED` invalid operation.
