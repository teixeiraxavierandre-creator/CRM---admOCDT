import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // "server-only" só existe para o Next; nos testes vira um módulo vazio.
      "server-only": fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: {
    // Banco separado só para testes: nunca toca no prisma/dev.db.
    env: { DATABASE_URL: "file:./prisma/test.db" },
    globalSetup: ["./tests/global-setup.ts"],
    fileParallelism: false,
    // Os testes de ponta a ponta (e2e/) são do Playwright: npm run test:e2e.
    include: ["tests/**/*.test.ts"],
    coverage: { include: ["src/**"], reporter: ["text-summary", "html"] },
  },
});
