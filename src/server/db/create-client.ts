import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Cria o cliente do banco. Hoje: SQLite local via better-sqlite3.
 * Para PostgreSQL (hospedagem), troca-se apenas este adaptador (ex.: @prisma/adapter-pg)
 * e o provider no schema — o restante do código não muda.
 */
export function createPrismaClient(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL não definida. Copie .env.example para .env.");
  const adapter = new PrismaBetterSqlite3({ url });
  return new PrismaClient({ adapter });
}
