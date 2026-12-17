import type { PrismaClient } from "@/generated/prisma/client";
import type { ActivityItem, LeadDetailData, LeadItem, StageItem, UserItem, Workspace } from "@/lib/types";
import { DEFAULT_SEGMENTS } from "../defaults";
import { activityScope, leadScope, pipelineScope, type Actor } from "../permissions/policy";
import { getLead } from "./access";

type Db = PrismaClient;
const iso = (d: Date | null) => (d ? d.toISOString() : null);

const leadInclude = { source: { select: { name: true } }, service: { select: { name: true } }, lossReason: { select: { name: true } } } as const;

type LeadRow = Awaited<ReturnType<Db["lead"]["findFirstOrThrow"]>> & {
  source: { name: string } | null; service: { name: string } | null; lossReason: { name: string } | null;
};

export function toLeadItem(l: LeadRow): LeadItem {
  return {
    id: l.id, fullName: l.fullName, company: l.company, phone: l.phone, whatsapp: l.whatsapp, email: l.email,
    segment: l.segment, city: l.city, state: l.state,
    sourceId: l.sourceId, source: l.source?.name ?? null, serviceId: l.serviceId, service: l.service?.name ?? null,
    valueCents: l.valueCents, ownerId: l.ownerId, stageId: l.stageId, status: l.status,
    lossReason: l.lossReason?.name ?? null, lossNote: l.lossNote, notes: l.notes, isTestData: l.isTestData,
    createdAt: l.createdAt.toISOString(), lastInteractionAt: iso(l.lastInteractionAt), closedAt: iso(l.closedAt),
  };
}

const toActivityItem = (a: { id: string; leadId: string; type: ActivityItem["type"]; title: string; description: string | null; dueAt: Date; doneAt: Date | null; assigneeId: string }): ActivityItem => ({
  id: a.id, leadId: a.leadId, type: a.type, title: a.title, description: a.description,
  dueAt: a.dueAt.toISOString(), doneAt: iso(a.doneAt), assigneeId: a.assigneeId,
});

const userSelect = { id: true, name: true, email: true, role: true, jobTitle: true, managerId: true, active: true, lastLoginAt: true } as const;

/** Monta o espaço de trabalho do usuário. TODA consulta usa o escopo do perfil. */
export async function loadWorkspace(db: Db, actor: Actor): Promise<Workspace> {
  const me = await db.user.findUniqueOrThrow({ where: { id: actor.id }, select: { managerId: true } });
  const userWhere =
    actor.role === "ADMIN" ? {}
    : actor.role === "GESTOR" ? { OR: [{ id: actor.id }, { managerId: actor.id, role: "VENDEDOR" as const }] }
    : { id: { in: [actor.id, ...(me.managerId ? [me.managerId] : [])] } };

  const [users, pipelines, leads, activities, sources, services, lossReasons] = await Promise.all([
    db.user.findMany({ where: userWhere, select: userSelect, orderBy: { name: "asc" } }),
    db.pipeline.findMany({ where: pipelineScope(actor), include: { stages: { where: { archivedAt: null }, orderBy: { position: "asc" } } } }),
    db.lead.findMany({ where: leadScope(actor), include: leadInclude, orderBy: { updatedAt: "desc" } }),
    db.activity.findMany({ where: activityScope(actor), orderBy: { dueAt: "asc" } }),
    db.leadSource.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.service.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.lossReason.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);

  // Nomes de quem aparece nas atividades concluídas antes de uma transferência (só o nome).
  const known = new Set(users.map((u) => u.id));
  const missing = [...new Set(activities.map((a) => a.assigneeId))].filter((id) => !known.has(id));
  const extra = missing.length ? await db.user.findMany({ where: { id: { in: missing } }, select: userSelect }) : [];

  const stages: StageItem[] = pipelines.flatMap((p) =>
    p.stages.map((s) => ({ id: s.id, name: s.name, color: s.color, type: s.type, order: s.position, ownerId: p.ownerId })),
  );

  return {
    now: new Date().toISOString(),
    users: [...users, ...extra].map((u): UserItem => ({ ...u, lastLoginAt: iso(u.lastLoginAt) })),
    stages,
    leads: leads.map(toLeadItem),
    activities: activities.map(toActivityItem),
    sources, services, lossReasons,
    segments: DEFAULT_SEGMENTS,
  };
}

/** Ficha completa do lead (NotFoundError fora do escopo). */
export async function loadLeadDetail(db: Db, actor: Actor, id: string): Promise<LeadDetailData> {
  const l = await getLead(db, actor, id);
  return {
    lead: toLeadItem(l),
    ownerName: l.owner.name,
    activities: l.activities.map((a) => ({ ...toActivityItem(a), assigneeName: a.assignee.name })),
    notes: l.noteItems.map((n) => ({ id: n.id, body: n.body, authorName: n.author.name, createdAt: n.createdAt.toISOString() })),
    timeline: l.timeline.map((t) => ({ id: t.id, type: t.type, message: t.message, actorName: t.actor.name, createdAt: t.createdAt.toISOString() })),
  };
}
