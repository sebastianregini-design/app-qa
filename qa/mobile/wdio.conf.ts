import "dotenv/config"
import {mkdirSync} from "node:fs"
import path from "node:path"

const repoRoot = process.cwd()
const appiumLogPath = path.join(repoRoot, "qa", "reports", "mobile", "appium")

mkdirSync(appiumLogPath, {recursive: true})

const appiumCommand =
  process.platform === "win32"
    ? path.resolve(process.cwd(), "node_modules", ".bin", "appium.exe")
    : path.resolve(process.cwd(), "node_modules", ".bin", "appium")

export const config = {
  runner: "local",

  specs: [path.join(repoRoot, "qa", "mobile", "tests", "**", "*.e2e.ts")],

  maxInstances: 1,

  capabilities: [
    {
      platformName: "Android",
      "appium:automationName": "UiAutomator2",
      "appium:deviceName": process.env.MOBILE_DEVICE_NAME ?? "Pixel_7",
      "appium:udid": process.env.MOBILE_DEVICE_UDID ?? "emulator-5554",
      "appium:appPackage":
        process.env.MOBILE_APP_PACKAGE ?? "com.cocos.trading",
      "appium:appActivity": process.env.MOBILE_APP_ACTIVITY ?? ".MainActivity",
      "appium:noReset": true,
      "appium:autoGrantPermissions": true,
      "appium:newCommandTimeout": 120,
      "appium:adbExecTimeout": 120_000,
      "appium:uiautomator2ServerInstallTimeout": 120_000,
    },
  ],

  logLevel: "warn",
  bail: 0,

  waitforTimeout: 10_000,
  connectionRetryTimeout: 120_000,
  connectionRetryCount: 1,

  services: [
    [
      "appium",
      {
        command: appiumCommand,
        args: {
          address: "127.0.0.1",
          port: 4723,
        },
        logPath: appiumLogPath,
      },
    ],
  ],
  framework: "mocha",

  reporters: [],

  mochaOpts: {
    ui: "bdd",
    timeout: 120_000,
  },
}
