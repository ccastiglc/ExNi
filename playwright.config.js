import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/island.spec.js",
  webServer: { command: "npm run preview", url: "http://127.0.0.1:4173" },
  use: {
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 960, height: 540 },
    launchOptions: {
      executablePath: process.env.EXNI_CHROMIUM,
      args: ["--enable-unsafe-swiftshader"],
    },
  },
});
