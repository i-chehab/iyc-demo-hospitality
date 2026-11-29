import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT || 4176);

/**
 * Functional tests run against the static export in ./out (run `pnpm build` first).
 * Chromium only: the cloud container ships a single pre-installed browser; WebGL there is
 * software-rendered (SwiftShader), so nothing here says anything about GPU performance.
 */
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  retries: 0,
  workers: 3,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
  },
  webServer: {
    command: `npx http-server out -p ${PORT} -c-1 --silent`,
    url: `http://localhost:${PORT}/en/`,
    reuseExistingServer: true,
    timeout: 30_000,
  },
  projects: [
    { name: "unit", testMatch: /pricing\.spec\.ts/ },
    { name: "desktop", testIgnore: /pricing\.spec\.ts/, grepInvert: /@mobile-only|@nowebgl/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", testIgnore: /pricing\.spec\.ts/, grep: /@mobile/, use: { ...devices["Pixel 7"] } },
    {
      name: "no-webgl",
      grep: /@nowebgl/,
      use: { ...devices["Desktop Chrome"], launchOptions: { args: ["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"] } },
    },
  ],
});
