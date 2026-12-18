import { defineConfig, devices } from "@playwright/test";

/*
 * Testes de ponta a ponta (Etapa 12). Rodam contra o sistema compilado (`next start`) e um banco
 * SEPARADO (prisma/e2e.db), recriado do zero a cada execução — nunca tocam no prisma/dev.db.
 * Uso: `npm run test:e2e` (compila e roda tudo). Relatório: `npx playwright show-report`.
 */
export const E2E_PORT = 3100;
export const E2E_DB = "file:./prisma/e2e.db";

export default defineConfig({
  testDir: "./e2e",
  // Os testes compartilham um banco; rodam em sequência, em ordem de arquivo (01-, 02-, ...).
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "e2e-report" }]],
  outputDir: "e2e-results",
  use: {
    baseURL: `http://localhost:${E2E_PORT}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "off",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    { name: "login", testMatch: /auth\.setup\.ts/ },
    { name: "sistema", dependencies: ["login"], testMatch: /\d\d-.*\.spec\.ts/ },
  ],
  webServer: {
    command: `node e2e/prepare-db.mjs && npx next start -p ${E2E_PORT}`,
    url: `http://localhost:${E2E_PORT}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { DATABASE_URL: E2E_DB },
    stdout: "ignore",
    stderr: "pipe",
  },
});
