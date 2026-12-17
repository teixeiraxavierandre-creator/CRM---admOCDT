import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

/** Recria o banco de testes do zero antes de cada execução. */
export default function setup() {
  for (const f of ["prisma/test.db", "prisma/test.db-wal", "prisma/test.db-shm", "prisma/test.db-journal"]) rmSync(f, { force: true });
  const env = { ...process.env, DATABASE_URL: "file:./prisma/test.db" };
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "pipe" });
}
