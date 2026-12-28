import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";

// Teruskan variabel dari .env.test ke webServer (next build & next start)
config({ path: ".env.test" });

const PORT = 3100; // Berbeda dari port next dev (3000)

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1, // Satu basis data uji bersama (produk_uji)
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      ...process.env,
      BETTER_AUTH_URL: `http://localhost:${PORT}`,
    },
  },
});
