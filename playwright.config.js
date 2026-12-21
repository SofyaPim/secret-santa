import process from "node:process";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: "http://localhost:5173",
  },
  ...(process.env.CI === "true"
    ? {
        webServer: {
          command: "npm run dev -- --host 0.0.0.0",
          url: "http://localhost:5173/secret-santa/",
          reuseExistingServer: false,
          timeout: 30_000,
        },
      }
    : {}),
});