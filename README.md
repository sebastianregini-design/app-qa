# Cocos QA Automation Challenge

React Native trading application built with Expo Router, TypeScript, TanStack Query, and a multi-tenant trading API.

This repository contains the QA solution for the Cocos automation challenge, including:

- risk-based test planning;
- API integration automation with Playwright;
- business-logic tests with Bun;
- Android E2E automation with WebdriverIO, Appium, and UiAutomator2;
- structured execution reports and evidence;
- exploratory API material with Postman;
- documented product findings.

The automation strategy intentionally follows a test-pyramid approach: financial and state invariants are validated primarily at API/unit level, while mobile E2E is kept thin and focused on high-value user journeys.

## Quick start

Install dependencies:

```sh
bun install
```

Create the local environment file:

```sh
cp .env.example .env
```

On PowerShell:

```powershell
Copy-Item .env.example .env
```

Set a unique candidate ID in `.env`:

```env
EXPO_PUBLIC_API_URL=https://dummy-api-topaz.vercel.app
EXPO_PUBLIC_CANDIDATE_ID=your-unique-candidate-id
EXPO_PUBLIC_BUGS_TIER=off
```

For the normal golden-path execution, keep:

```env
EXPO_PUBLIC_BUGS_TIER=off
```

Once the Android prerequisites described below are ready, the complete QA validation can be executed with:

```sh
bun run qa:all
```

This is the main challenge execution command.

## QA commands

| Command             | Purpose                                                |
| ------------------- | ------------------------------------------------------ |
| `bun run qa:check`  | QA formatting, linting, and mobile TypeScript checks   |
| `bun run qa:unit`   | Bun unit/business-logic tests                          |
| `bun run qa:api`    | Playwright API integration suite                       |
| `bun run qa:mobile` | Android mobile E2E suite                               |
| `bun run qa:all`    | Runs checks, unit, API, and mobile suites sequentially |

Individual suites can be run independently during development or debugging.

## Environment

`.env` configures both the application and mobile automation:

| Variable                   | Required | Description                                                                   |
| -------------------------- | -------- | ----------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL`      | yes      | Base URL of the dummy trading API                                             |
| `EXPO_PUBLIC_CANDIDATE_ID` | yes      | Tenant used by the app/mobile scenarios to isolate cash, holdings, and orders |
| `EXPO_PUBLIC_BUGS_TIER`    | no       | `off`, `easy`, `medium`, or `hard`; defaults to `off`                         |

Environment variables are consumed by Expo at bundle time. Restart Metro after changing `.env`.

The normal regression suite is designed around `EXPO_PUBLIC_BUGS_TIER=off`. The other tiers intentionally enable seeded API defects and are useful for mutation/sensitivity exploration rather than golden-path validation.

## Android mobile prerequisites

The mobile suite requires:

- Node.js compatible with Expo SDK 56;
- Bun;
- Java/JDK;
- Android SDK and `adb`;
- an Android emulator or compatible Android device;
- Appium UiAutomator2 driver.

Install the UiAutomator2 driver once:

```sh
bunx appium driver install uiautomator2
```

The default mobile configuration expects:

```text
device name: Pixel_7
UDID: emulator-5554
package: com.cocos.trading
activity: .MainActivity
```

They can be overridden with:

```text
MOBILE_DEVICE_NAME
MOBILE_DEVICE_UDID
MOBILE_APP_PACKAGE
MOBILE_APP_ACTIVITY
```

Build/install the Android application when required:

```sh
bun run prebuild
bun run android
```

Start Metro in a separate terminal:

```sh
bun run start
```

For an emulator/device using `adb reverse`, ensure Metro is reachable:

```sh
adb reverse tcp:8081 tcp:8081
```

A quick Metro health check can be performed with:

```sh
curl http://127.0.0.1:8081/status
```

Expected response:

```text
packager-status:running
```

The WDIO configuration starts Appium automatically through the locally installed `@wdio/appium-service`; a separate global Appium server is not required.

## Automation architecture

The QA solution is organized under:

```text
qa/
├── api/
│   ├── reporters/
│   ├── support/
│   └── tests/
├── docs/
│   ├── bugs/
│   └── evidence/
├── mobile/
│   ├── support/
│   └── tests/
├── postman/
└── reports/
```

`qa/reports/` contains generated runtime artifacts and is intentionally ignored by Git.

### API integration

The API suite uses Playwright Test with TypeScript and validates the stateful trading API directly.

Coverage includes:

- required headers;
- reset behavior;
- instruments and search consistency;
- MARKET BUY;
- MARKET SELL;
- invalid/rejected orders and state invariants;
- LIMIT BUY reservations;
- LIMIT SELL reservations;
- candidate isolation.

The suite uses schema validation and domain-specific assertions for financial/state consistency.

Each execution generates a unique run context and evidence for relevant scenarios.

Run it with:

```sh
bun run qa:api
```

### Unit and business logic

Business logic that does not require full UI orchestration is validated at unit level.

Additional challenge coverage includes:

- ARS-to-shares floor conversion;
- fractional-share validation;
- insufficient ARS validation;
- LIMIT price validation;
- order payload semantics.

Run it with:

```sh
bun run qa:unit
```

### Mobile E2E

Mobile automation intentionally covers a small number of high-value integration journeys rather than duplicating the API suite.

Current Android scenarios are:

| ID       | Scenario                             | Risk                                                    |
| -------- | ------------------------------------ | ------------------------------------------------------- |
| `MOB-01` | MARKET BUY critical journey          | Successful trading flow and UI/backend propagation      |
| `MOB-02` | Partial MARKET SELL critical journey | Holdings reduction and order propagation                |
| `MOB-03` | Insufficient-cash BUY rejection      | Rejected operation must not become persisted/successful |

Run them with:

```sh
bun run qa:mobile
```

The mobile tests use deterministic API setup when it reduces unnecessary UI duplication. For example, `MOB-02` seeds its initial holdings through the API and exercises the SELL behavior through the UI.

This keeps the scenarios independent: one mobile test never requires another mobile test to have run first.

## State isolation

The API is stateful, so test isolation is treated as a first-class concern.

API automation uses isolated candidate identities so tests do not depend on execution order or state left by another scenario.

Mobile tests use the candidate configured in `.env` and reset its state as part of scenario setup.

The automated challenge environment can safely use `/reset` because it operates on an isolated test tenant.

In an environment where reset is unavailable or unsafe, the preferred strategy would be:

- ephemeral test identities/tenants;
- deterministic seeded fixtures;
- state-aware setup;
- cleanup limited to resources owned by the test;
- no destructive reset of shared production state.

## Risk-to-test traceability

| Risk                                        | Primary coverage                 |
| ------------------------------------------- | -------------------------------- |
| Cash consistency after MARKET BUY           | API MARKET BUY tests             |
| Holdings consistency after MARKET SELL      | API MARKET SELL + `MOB-02`       |
| Invalid order must not mutate account state | API negative-order coverage      |
| LIMIT BUY cash reservation/release          | API LIMIT BUY coverage           |
| LIMIT SELL share reservation/release        | API LIMIT SELL coverage          |
| Candidate data leakage                      | API candidate-isolation coverage |
| ARS conversion and form semantics           | Unit/business-logic tests        |
| Successful mobile BUY integration           | `MOB-01`                         |
| Successful mobile partial SELL integration  | `MOB-02`                         |
| Insufficient-cash rejection in mobile UI    | `MOB-03`                         |
| Portfolio detail synchronization            | Manual finding `QA-001`          |

## Reports and evidence

### API

The Playwright suite produces:

- structured console output;
- HTML report;
- JUnit XML;
- test artifacts/evidence.

Generated files are written under `qa/reports/` using a run-specific directory.

### Mobile

Each mobile scenario records evidence under:

```text
qa/reports/mobile/<run-id>/evidence/<scenario-id>/
```

Typical artifacts include:

```text
journey.mp4
final-screen.png
page-source.xml
evidence.json
```

The custom mobile console output prints direct local links to these artifacts.

Appium service logs are written under:

```text
qa/reports/mobile/appium/
```

## Product finding

A reproducible Portfolio synchronization defect was found during exploratory testing and documented as `QA-001`.

The defect affects consistency between the Portfolio root state and the position-detail view after a subsequent trade/navigation sequence.

Documentation:

```text
qa/docs/BUG_REPORT.md
qa/docs/bugs/QA-001.md
qa/docs/evidence/QA-001/
```

The issue is intentionally documented as a product finding rather than forced into the normal green mobile regression suite while the defect remains open.

## Postman

`qa/postman/` contains an additional API exploration collection.

It is supporting material rather than the primary automation framework. The maintained automated API regression suite is Playwright.

See:

```text
qa/postman/POSTMAN.md
```

## Test plan

The risk-based strategy, scope, assumptions, out-of-scope decisions, test layers, state-management approach, and execution strategy are documented in:

```text
qa/docs/TEST_PLAN.md
```

## Baseline TypeScript observation

The project-level command:

```sh
bunx tsc --noEmit
```

currently reports a baseline TypeScript error for the side-effect import:

```text
src/app/_layout.tsx
../global.css
```

The stylesheet exists; the issue is related to missing TypeScript declarations for that side-effect import.

This observation is separate from the QA automation implementation and from product finding `QA-001`.

The QA mobile TypeScript code is validated independently with:

```sh
bun run qa:typecheck:mobile
```

## Original application commands

The original project workflows remain available:

```sh
bun run start
bun run android
bun run ios
bun run format
bun run format:check
bun run lint
```
