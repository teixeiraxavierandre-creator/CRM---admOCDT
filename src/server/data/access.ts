/*
 * Camada única de acesso a dados (repositório).
 * Toda leitura de leads, atividades, funis, vendedores e transferências passa por aqui
 * e SEMPRE recebe o escopo do usuário. Nenhuma tela ou ação consulta essas tabelas direto
 * (um teste automático verifica isso).
 */
import type { LeadStatus, PrismaClient } from "@/generated/prisma/client";
import { NotFoundError } from "../errors";
import { activityScope, assertCan, leadScope, pipelineScope, sellerScope, transferScope, type Actor } from "../permissions/policy";

type Db = PrismaClient;

/* ── Vendedores ── */

export async function listVisibleSellers(db: Db, actor: Actor, opts: { includeInactive?: boolean } = {}) {
  return db.user.findMany({
    where: { ...sellerScope(actor), ...(opts.includeInactive ? {} : { active: true }) },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, jobTitle: true, active: true, managerId: true },
  });
}

/** Garante que o vendedor está no escopo (ex.: criar lead para ele, transferir para ele). */
export async function assertSellerAccess(db: Db, actor: Actor, sellerId: string) {
  const seller = await db.user.findFirst({ where: { AND: [{ id: sellerId }, sellerScope(actor)] }, select: { id: true, name: true, active: true } });
  if (!seller) throw new NotFoundError("Vendedor não encontrado.");
  return seller;
}

/* ── Leads ── */

export type LeadFilters = { q?: string; status?: LeadStatus; ownerId?: string; stageId?: string };

export async function listLeads(db: Db, actor: Actor, f: LeadFilters = {}) {
  assertCan(actor, "lead.view");
  const q = f.q?.trim();
  return db.lead.findMany({
    where: {
      AND: [
        leadScope(actor), // o escopo vem primeiro e nunca é substituído pelos filtros
        f.status ? { status: f.status } : {},
        f.ownerId ? { ownerId: f.ownerId } : {},
        f.stageId ? { stageId: f.stageId } : {},
        q ? { OR: [{ fullName: { contains: q } }, { company: { contains: q } }, { phone: { contains: q } }, { whatsapp: { contains: q } }, { email: { contains: q } }] } : {},
      ],
    },
    orderBy: { updatedAt: "desc" },
    include: { owner: { select: { id: true, name: true } }, stage: { select: { id: true, name: true, color: true, type: true } }, source: { select: { name: true } } },
  });
}

/** Lead completo, ou NotFoundError se não existir ou estiver fora do escopo (mesma resposta). */
/**
 * Só para auditoria: diz se o ID pertence a um lead real (fora do escopo de quem pediu).
 * A resposta para a tela continua "não encontrado"; isto serve apenas para registrar tentativas.
 */
export async function leadExists(db: Db, id: string) {
  if (!id || id.length > 64) return false;
  return (await db.lead.count({ where: { id } })) > 0;
}

export async function getLead(db: Db, actor: Actor, id: string) {
  assertCan(actor, "lead.view");
  const lead = await db.lead.findFirst({
    where: { AND: [{ id }, leadScope(actor)] },
    include: {
      owner: { select: { id: true, name: true, managerId: true } },
      stage: true,
      source: true,
      service: true,
      lossReason: true,
      activities: { orderBy: { dueAt: "asc" }, include: { assignee: { select: { id: true, name: true } } } },
      noteItems: { orderBy: { createdAt: "desc" }, include: { author: { select: { id: true, name: true } } } },
      timeline: { orderBy: { createdAt: "desc" }, include: { actor: { select: { id: true, name: true } } } },
    },
  });
  if (!lead) throw new NotFoundError("Lead não encontrado.");
  return lead;
}

/** Checagem leve usada por TODA escrita em lead (editar, mover, nota, atividade, transferir, excluir). */
export async function assertLeadAccess(db: Db, actor: Actor, leadId: string) {
  const lead = await db.lead.findFirst({ where: { AND: [{ id: leadId }, leadScope(actor)] } });
  if (!lead) throw new NotFoundError("Lead não encontrado.");
  return lead;
}

/* ── Atividades ── */

export async function listActivities(db: Db, actor: Actor, opts: { open?: boolean } = {}) {
  return db.activity.findMany({
    where: { AND: [activityScope(actor), opts.open ? { doneAt: null } : {}] },
    orderBy: { dueAt: "asc" },
    include: { lead: { select: { id: true, fullName: true, company: true } }, assignee: { select: { id: true, name: true } } },
  });
}

/* ── Funis ── */

/** Funil de um vendedor. Sem ownerId: o do próprio vendedor logado. */
export async function getPipeline(db: Db, actor: Actor, ownerId = actor.id) {
  const pipeline = await db.pipeline.findFirst({
    where: { AND: [{ ownerId }, pipelineScope(actor)] },
    include: { owner: { select: { id: true, name: true } }, stages: { where: { archivedAt: null }, orderBy: { position: "asc" } } },
  });
  if (!pipeline) throw new NotFoundError("Funil não encontrado.");
  return pipeline;
}

/** Só o dono do funil (vendedor) ou o Admin podem alterar as etapas. */
export async function assertPipelineEditable(db: Db, actor: Actor, ownerId: string) {
  assertCan(actor, "pipeline.customize");
  if (actor.role === "VENDEDOR" && ownerId !== actor.id) throw new NotFoundError("Funil não encontrado.");
  return getPipeline(db, actor, ownerId);
}

/** Leads ativos numa etapa (usar só depois de assertPipelineEditable no funil da etapa). */
export async function countLeadsInStage(db: Db, stageId: string) {
  return db.lead.count({ where: { stageId, deletedAt: null } });
}

/** Funil "virgem": nenhum lead (nem excluído) e nenhuma transferência citam suas etapas. Pode ser removido. */
export async function isPipelineUnused(db: Pick<Db, "lead" | "leadTransfer">, ownerId: string) {
  const inStage = { stage: { pipeline: { ownerId } } };
  const [leads, transfers] = await Promise.all([
    db.lead.count({ where: inStage }),
    db.leadTransfer.count({ where: { OR: [{ fromStage: { pipeline: { ownerId } } }, { toStage: { pipeline: { ownerId } } }] } }),
  ]);
  return leads === 0 && transfers === 0;
}

/* ── Transferências ── */

export async function listTransfers(db: Db, actor: Actor) {
  assertCan(actor, "transfer.view");
  return db.leadTransfer.findMany({
    where: transferScope(actor),
    orderBy: { createdAt: "desc" },
    include: {
      lead: { select: { id: true, fullName: true, company: true, deletedAt: true } },
      fromUser: { select: { name: true } },
      toUser: { select: { name: true } },
      byUser: { select: { name: true } },
      fromStage: { select: { name: true } },
      toStage: { select: { name: true } },
    },
  });
}

/** Atividade dentro do escopo (via lead). NotFoundError caso contrário. */
export async function assertActivityAccess(db: Db, actor: Actor, activityId: string) {
  const activity = await db.activity.findFirst({
    where: { AND: [{ id: activityId }, activityScope(actor)] },
    include: { lead: { select: { id: true, ownerId: true } } },
  });
  if (!activity) throw new NotFoundError("Atividade não encontrada.");
  return activity;
}

/* ── Auditoria (somente Admin) ── */

export const AUDIT_CATEGORIES = {
  lead: "Leads",
  activity: "Atividades",
  pipeline: "Funis",
  user: "Usuários e permissões",
  settings: "Configurações",
  auth: "Acesso (login)",
  security: "Segurança (acessos negados)",
  audit: "Auditoria",
} as const;
export type AuditCategory = keyof typeof AUDIT_CATEGORIES;
export const isAuditCategory = (v: unknown): v is AuditCategory => typeof v === "string" && Object.hasOwn(AUDIT_CATEGORIES, v);

export type AuditFilters = {
  actorId?: string | null;
  category?: string | null;
  entityId?: string | null;
  from?: string | null; // AAAA-MM-DD (horário de Brasília)
  to?: string | null;
  q?: string | null;
};
export const AUDIT_PAGE_SIZE = 50;

const isDay = (v: string | null | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** Monta o filtro do banco a partir dos parâmetros da tela (valores inválidos são ignorados). */
export function auditWhere(f: AuditFilters) {
  const and: object[] = [];
  if (f.actorId) and.push({ actorId: f.actorId.slice(0, 64) });
  if (isAuditCategory(f.category)) and.push({ action: { startsWith: `${f.category}.` } });
  if (f.entityId) and.push({ entityId: f.entityId.slice(0, 64) });
  if (isDay(f.from)) and.push({ createdAt: { gte: new Date(`${f.from}T00:00:00-03:00`) } });
  if (isDay(f.to)) and.push({ createdAt: { lt: new Date(new Date(`${f.to}T00:00:00-03:00`).getTime() + 86_400_000) } });
  const q = f.q?.trim().slice(0, 100);
  if (q) and.push({ summary: { contains: q } });
  return and.length ? { AND: and } : {};
}

/** Busca paginada no registro de auditoria (somente Admin). */
export async function searchAuditLogs(db: Db, actor: Actor, filters: AuditFilters, page = 1) {
  assertCan(actor, "audit.view");
  const where = auditWhere(filters);
  const p = Number.isInteger(page) && page > 0 ? Math.min(page, 10_000) : 1;
  const [total, rows] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (p - 1) * AUDIT_PAGE_SIZE,
      take: AUDIT_PAGE_SIZE,
      include: { actor: { select: { id: true, name: true } } },
    }),
  ]);
  return { total, page: p, pageSize: AUDIT_PAGE_SIZE, rows };
}

/** Exportação (CSV) do resultado filtrado, limitada para não travar o servidor. */
export async function exportAuditLogs(db: Db, actor: Actor, filters: AuditFilters, limit = 10_000) {
  assertCan(actor, "audit.export");
  return db.auditLog.findMany({
    where: auditWhere(filters),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
    include: { actor: { select: { name: true, email: true } } },
  });
}

/** Nomes para IDs citados no "antes → depois" (gestor, origem, serviço). Somente Admin. */
export async function resolveAuditNames(db: Db, actor: Actor, ids: string[]) {
  assertCan(actor, "audit.view");
  const uniq = [...new Set(ids)].slice(0, 500);
  if (!uniq.length) return {};
  const [users, sources, services] = await Promise.all([
    db.user.findMany({ where: { id: { in: uniq } }, select: { id: true, name: true } }),
    db.leadSource.findMany({ where: { id: { in: uniq } }, select: { id: true, name: true } }),
    db.service.findMany({ where: { id: { in: uniq } }, select: { id: true, name: true } }),
  ]);
  return Object.fromEntries([...users, ...sources, ...services].map((x) => [x.id, x.name]));
}

/** Pessoas que aparecem no registro (para o filtro "Quem"). */
export async function listAuditActors(db: Db, actor: Actor) {
  assertCan(actor, "audit.view");
  return db.user.findMany({ where: { auditLogs: { some: {} } }, select: { id: true, name: true }, orderBy: { name: "asc" } });
}

export async function listAuditLogs(db: Db, actor: Actor, opts: { take?: number } = {}) {
  assertCan(actor, "audit.view");
  return db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: opts.take ?? 500,
    include: { actor: { select: { id: true, name: true } } },
  });
}
