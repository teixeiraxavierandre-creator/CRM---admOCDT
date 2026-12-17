import "server-only";
import { createPrismaClient } from "./create-client";

/**
 * Cliente único do banco para a aplicação (somente no servidor).
 * Em desenvolvimento, reaproveita a conexão entre recarregamentos do Next.js.
 */
const globalForDb = globalThis as unknown as { db?: ReturnType<typeof createPrismaClient> };

export const db = globalForDb.db ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForDb.db = db;
