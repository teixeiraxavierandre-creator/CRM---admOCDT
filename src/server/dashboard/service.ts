/*
 * Dashboard (Etapa 10): os indicadores são calculados NO SERVIDOR, a partir do espaço de trabalho
 * já filtrado pelo escopo do perfil. O navegador recebe só os números agregados.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import { computeDashboard, isPeriod, type PeriodKey } from "@/lib/dashboard";
import { assertSellerAccess } from "../data/access";
import { loadWorkspace } from "../data/workspace";
import { NotFoundError } from "../errors";
import { assertCan, type Actor } from "../permissions/policy";

type Db = PrismaClient;

export async function getDashboard(db: Db, actor: Actor, opts: { period?: string; sellerId?: string | null } = {}) {
  assertCan(actor, "lead.view");
  const period: PeriodKey = isPeriod(opts.period) ? opts.period : "mes";
  const ws = await loadWorkspace(db, actor);

  // Filtro por vendedor: só gestor/admin, e só dentro do próprio escopo (conferido no banco).
  let sellerId: string | null = null;
  if (actor.role !== "VENDEDOR" && opts.sellerId) {
    try {
      sellerId = (await assertSellerAccess(db, actor, opts.sellerId)).id;
    } catch (e) {
      if (!(e instanceof NotFoundError)) throw e;
      sellerId = null; // fora do escopo: ignora o filtro (nenhum dado extra é exposto)
    }
  }

  const leads = sellerId ? ws.leads.filter((l) => l.ownerId === sellerId) : ws.leads;
  const ids = new Set(leads.map((l) => l.id));
  const data = computeDashboard(
    {
      now: ws.now,
      leads,
      activities: ws.activities.filter((a) => ids.has(a.leadId)),
      stages: sellerId ? ws.stages.filter((s) => s.ownerId === sellerId) : ws.stages,
      users: ws.users,
    },
    period,
  );
  const sellers = ws.users.filter((u) => u.role === "VENDEDOR" && actor.role !== "VENDEDOR").map((u) => ({ id: u.id, name: u.name, active: u.active }));
  return { ...data, sellerId, sellers, sellerName: sellerId ? ws.users.find((u) => u.id === sellerId)?.name ?? null : null };
}
export type DashboardPayload = Awaited<ReturnType<typeof getDashboard>>;
