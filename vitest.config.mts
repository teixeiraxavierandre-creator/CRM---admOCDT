import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // Banco separado só para testes: nunca toca no prisma/dev.db.
    env: { DATABASE_URL: "file:./prisma/test.db" },
    globalSetup: ["./tests/global-setup.ts"],
    fileParallelism: false,
  },
});
