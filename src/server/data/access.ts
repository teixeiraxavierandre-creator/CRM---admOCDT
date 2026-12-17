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

export async function listAuditLogs(db: Db, actor: Actor, opts: { take?: number } = {}) {
  assertCan(actor, "audit.view");
  return db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: opts.take ?? 500,
    include: { actor: { select: { id: true, name: true } } },
  });
}
