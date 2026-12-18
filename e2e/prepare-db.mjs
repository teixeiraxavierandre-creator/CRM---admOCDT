// Recria o banco dos testes de ponta a ponta (prisma/e2e.db) com os dados de TESTE do seed.
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

for (const f of ["prisma/e2e.db", "prisma/e2e.db-wal", "prisma/e2e.db-shm", "prisma/e2e.db-journal"]) rmSync(f, { force: true });
const env = { ...process.env, DATABASE_URL: "file:./prisma/e2e.db" };
execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
execSync("npx prisma db seed", { env, stdio: "pipe" });
console.log("[e2e] banco de testes recriado");
