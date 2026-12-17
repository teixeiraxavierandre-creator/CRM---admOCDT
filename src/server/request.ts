import "server-only";
import { headers } from "next/headers";

/** IP e navegador da requisição atual (para auditoria e limite de tentativas). */
export async function getRequestInfo() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  return { ip, userAgent: h.get("user-agent") };
}
