/*
 * Etapa 11: registro de tentativas de acesso negadas e tratamento de erros inesperados.
 */
import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import { audit } from "./audit";
import type { Actor } from "./permissions/policy";

type Req = { ip?: string | null; userAgent?: string | null };

/** Evita inundar a auditoria: a mesma tentativa (pessoa + alvo) é registrada no máximo 1x por minuto. */
const recent = new Map<string, number>();
const WINDOW_MS = 60_000;

export function shouldRecord(key: string, now = Date.now()) {
  const last = recent.get(key);
  if (last !== undefined && now - last < WINDOW_MS) return false;
  recent.set(key, now);
  if (recent.size > 5_000) for (const [k, t] of recent) if (now - t >= WINDOW_MS) recent.delete(k);
  return true;
}

/**
 * Registra na auditoria uma tentativa de acesso negada (área sem permissão, ação proibida,
 * registro fora do escopo). Nunca derruba a requisição: falha ao gravar é só logada.
 */
export async function recordDenied(
  db: Pick<PrismaClient, "auditLog">,
  actor: Actor | null,
  what: { area: string; entityType?: string; entityId?: string | null; detail?: string },
  req: Req = {},
) {
  const key = `${actor?.id ?? req.ip ?? "?"}|${what.area}|${what.entityId ?? ""}`;
  if (!shouldRecord(key)) return false;
  try {
    await audit(db, {
      actorId: actor?.id ?? null,
      action: "security.access_denied",
      entityType: what.entityType ?? "Sistema",
      entityId: what.entityId ?? null,
      summary: `Acesso negado: ${what.area}${what.detail ? ` (${what.detail})` : ""}`,
      ip: req.ip ?? null,
      userAgent: req.userAgent ?? null,
    });
    return true;
  } catch (e) {
    console.error("[segurança] falha ao registrar acesso negado", e);
    return false;
  }
}

/** Erro inesperado: registra o detalhe só no servidor e devolve um código curto para o usuário informar. */
export function reportUnexpected(e: unknown, where: string) {
  const code = randomBytes(4).toString("hex").toUpperCase();
  console.error(`[erro ${code}] ${where}`, e);
  return code;
}
