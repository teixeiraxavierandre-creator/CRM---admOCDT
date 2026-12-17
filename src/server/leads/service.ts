/*
 * Regras de gravação de leads, anotações e atividades.
 * Toda função: (1) confere a permissão do perfil, (2) confere o escopo do lead/vendedor,
 * (3) grava a alteração, a linha do tempo e a auditoria NA MESMA TRANSAÇÃO.
 */
import { z } from "zod";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { audit } from "../audit";
import { assertActivityAccess, assertLeadAccess, assertSellerAccess } from "../data/access";
import { DomainError } from "../errors";
import { assertCan, type Actor } from "../permissions/policy";

type Db = PrismaClient;
type Req = { ip: string; userAgent: string | null };

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const optText = (max: number) => z.string().trim().max(max, `Máximo de ${max} caracteres.`).optional().transform((v) => v || null);

/** "1.234,56" / "1234.56" / "1234" → centavos. Vazio → 0. */
export function parseMoneyToCents(raw: string | null | undefined): number {
  const s = (raw ?? "").replace(/[R$\s]/g, "");
  if (!s) return 0;
  // Formato brasileiro: "1.500,00" e "1.500" (ponto separa milhar). "1500.50" (ponto decimal) também é aceito.
  const normalized = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s;
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0) throw new DomainError("Valor inválido. Use o formato 1.500,00.", "value");
  if (n > 100_000_000) throw new DomainError("Valor acima do limite permitido.", "value");
  return Math.round(n * 100);
}

export const leadInputSchema = z.object({
  fullName: z.string().trim().min(2, "Informe o nome do lead.").max(120),
  company: optText(120),
  whatsapp: optText(30),
  phone: optText(30),
  email: z.string().trim().max(160).optional().transform((v) => v || null)
    .refine((v) => !v || z.email().safeParse(v).success, "E-mail inválido."),
  segment: optText(60),
  city: optText(80),
  state: z.string().trim().optional().transform((v) => v || null).refine((v) => !v || UFS.includes(v), "UF inválida."),
  sourceId: optText(40),
  serviceId: optText(40),
  value: z.string().optional(),
  notes: optText(4000),
  ownerId: optText(40),
});
export type LeadInput = z.input<typeof leadInputSchema>;

const FIELD_LABEL: Record<string, string> = {
  fullName: "Nome", company: "Empresa", whatsapp: "WhatsApp", phone: "Telefone", email: "E-mail", segment: "Segmento",
  city: "Cidade", state: "UF", sourceId: "Origem", serviceId: "Serviço", valueCents: "Valor", notes: "Observações",
};

async function assertListItem(db: Db, kind: "source" | "service", id: string | null, current?: string | null) {
  if (!id) return null;
  // Um item desativado continua valendo para o lead que já o usava (só não pode ser escolhido de novo).
  if (current && id === current) return id;
  const item = kind === "source" ? await db.leadSource.findUnique({ where: { id } }) : await db.service.findUnique({ where: { id } });
  if (!item || !item.active) throw new DomainError(kind === "source" ? "Escolha uma origem válida." : "Escolha um serviço válido.", kind === "source" ? "sourceId" : "serviceId");
  return id;
}

export async function createLead(db: Db, actor: Actor, raw: LeadInput, req: Req) {
  assertCan(actor, "lead.create");
  const input = leadInputSchema.parse(raw);
  const valueCents = parseMoneyToCents(input.value);

  // Vendedor sempre cria para si; gestor/admin escolhem um vendedor do próprio escopo.
  const ownerId = actor.role === "VENDEDOR" ? actor.id : input.ownerId;
  if (!ownerId) throw new DomainError("Escolha o vendedor responsável.", "ownerId");
  const owner = await assertSellerAccess(db, actor, ownerId);
  if (!owner.active) throw new DomainError("Este vendedor está desativado.", "ownerId");
  const [sourceId, serviceId] = await Promise.all([assertListItem(db, "source", input.sourceId), assertListItem(db, "service", input.serviceId)]);

  const firstStage = await db.pipelineStage.findFirst({
    where: { pipeline: { ownerId }, type: "OPEN", archivedAt: null },
    orderBy: { position: "asc" },
  });
  if (!firstStage) throw new DomainError("O funil deste vendedor não tem etapa inicial.");

  const now = new Date();
  return db.$transaction(async (tx) => {
    const { ownerId: _o, value: _v, ...fields } = input;
    void _o; void _v;
    const lead = await tx.lead.create({
      data: { ...fields, sourceId, serviceId, valueCents, ownerId, stageId: firstStage.id, createdById: actor.id, lastInteractionAt: now },
    });
    await tx.timelineEvent.create({
      data: { leadId: lead.id, type: "CRIADO", actorId: actor.id, message: ownerId === actor.id ? "Lead criado" : `Lead criado e atribuído a ${owner.name}` },
    });
    await audit(tx, {
      actorId: actor.id, action: "lead.created", entityType: "Lead", entityId: lead.id,
      summary: `Lead ${lead.company || lead.fullName} criado para ${owner.name}`, ip: req.ip, userAgent: req.userAgent,
    });
    return lead;
  });
}

export async function updateLead(db: Db, actor: Actor, leadId: string, raw: LeadInput, req: Req) {
  assertCan(actor, "lead.edit");
  const before = await assertLeadAccess(db, actor, leadId);
  const input = leadInputSchema.parse(raw);
  const valueCents = parseMoneyToCents(input.value);
  const [sourceId, serviceId] = await Promise.all([
    assertListItem(db, "source", input.sourceId, before.sourceId),
    assertListItem(db, "service", input.serviceId, before.serviceId),
  ]);

  const next = {
    fullName: input.fullName, company: input.company, whatsapp: input.whatsapp, phone: input.phone, email: input.email,
    segment: input.segment, city: input.city, state: input.state, sourceId, serviceId, valueCents, notes: input.notes,
  };
  const changes: Record<string, { de: unknown; para: unknown }> = {};
  for (const k of Object.keys(next) as (keyof typeof next)[]) if (before[k] !== next[k]) changes[k] = { de: before[k], para: next[k] };
  if (!Object.keys(changes).length) return before;

  return db.$transaction(async (tx) => {
    const lead = await tx.lead.update({ where: { id: leadId }, data: next });
    const labels = Object.keys(changes).map((k) => FIELD_LABEL[k] ?? k);
    await tx.timelineEvent.create({
      data: { leadId, type: "EDITADO", actorId: actor.id, message: `Dados alterados: ${labels.join(", ")}`, data: changes as Prisma.InputJsonValue },
    });
    await audit(tx, {
      actorId: actor.id, action: "lead.updated", entityType: "Lead", entityId: leadId,
      summary: `Lead ${lead.company || lead.fullName} editado (${labels.join(", ")})`, diff: changes as never, ip: req.ip, userAgent: req.userAgent,
    });
    return lead;
  });
}

export async function addNote(db: Db, actor: Actor, leadId: string, body: string, req: Req) {
  assertCan(actor, "lead.edit");
  await assertLeadAccess(db, actor, leadId);
  const text = body.trim();
  if (!text) throw new DomainError("Escreva a anotação.", "body");
  if (text.length > 4000) throw new DomainError("Anotação muito longa (máximo de 4.000 caracteres).", "body");
  return db.$transaction(async (tx) => {
    const note = await tx.note.create({ data: { leadId, body: text, authorId: actor.id } });
    await tx.timelineEvent.create({ data: { leadId, type: "NOTA", actorId: actor.id, message: text } });
    await tx.lead.update({ where: { id: leadId }, data: { lastInteractionAt: new Date() } });
    await audit(tx, { actorId: actor.id, action: "lead.note_added", entityType: "Lead", entityId: leadId, summary: "Anotação registrada", ip: req.ip, userAgent: req.userAgent });
    return note;
  });
}

export const activityInputSchema = z.object({
  type: z.enum(["LIGACAO", "WHATSAPP", "EMAIL", "REUNIAO", "TAREFA"], { error: "Escolha o tipo." }),
  title: z.string().trim().min(2, "Informe o título.").max(160),
  description: optText(2000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
  time: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")).transform((v) => v || "09:00"),
});
export type ActivityInput = z.input<typeof activityInputSchema>;

const ACTIVITY_LABEL = { LIGACAO: "Ligação", WHATSAPP: "WhatsApp", EMAIL: "E-mail", REUNIAO: "Reunião", TAREFA: "Tarefa" } as const;

export async function createActivity(db: Db, actor: Actor, leadId: string, raw: ActivityInput, req: Req) {
  assertCan(actor, "activity.manage");
  const lead = await assertLeadAccess(db, actor, leadId);
  const input = activityInputSchema.parse(raw);
  // Horário de Brasília (o CRM opera no fuso de São Paulo).
  const dueAt = new Date(`${input.date}T${input.time}:00-03:00`);
  if (Number.isNaN(dueAt.getTime())) throw new DomainError("Data inválida.", "date");

  return db.$transaction(async (tx) => {
    // A tarefa é sempre do dono do lead (regra também garantida pelo banco).
    const activity = await tx.activity.create({
      data: { leadId, type: input.type, title: input.title, description: input.description, dueAt, assigneeId: lead.ownerId, createdById: actor.id },
    });
    await tx.timelineEvent.create({ data: { leadId, type: "ATIVIDADE_CRIADA", actorId: actor.id, message: `${ACTIVITY_LABEL[input.type]} agendada: ${input.title}` } });
    await audit(tx, { actorId: actor.id, action: "activity.created", entityType: "Atividade", entityId: activity.id, summary: `${ACTIVITY_LABEL[input.type]} agendada: ${input.title}`, ip: req.ip, userAgent: req.userAgent });
    return activity;
  });
}

export async function setActivityDone(db: Db, actor: Actor, activityId: string, done: boolean, req: Req) {
  assertCan(actor, "activity.manage");
  const activity = await assertActivityAccess(db, actor, activityId);
  if (!!activity.doneAt === done) return activity;
  return db.$transaction(async (tx) => {
    const updated = await tx.activity.update({ where: { id: activityId }, data: { doneAt: done ? new Date() : null } });
    await tx.timelineEvent.create({
      data: { leadId: activity.leadId, type: done ? "ATIVIDADE_CONCLUIDA" : "REABERTO", actorId: actor.id, message: `${done ? "Atividade concluída" : "Atividade reaberta"}: ${activity.title}` },
    });
    if (done) await tx.lead.update({ where: { id: activity.leadId }, data: { lastInteractionAt: new Date() } });
    await audit(tx, { actorId: actor.id, action: done ? "activity.completed" : "activity.reopened", entityType: "Atividade", entityId: activityId, summary: `${done ? "Concluída" : "Reaberta"}: ${activity.title}`, ip: req.ip, userAgent: req.userAgent });
    return updated;
  });
}

/** Exclusão lógica (somente Admin): some das telas, mas o registro e o histórico ficam no banco. */
export async function deleteLead(db: Db, actor: Actor, leadId: string, req: Req) {
  assertCan(actor, "lead.delete", "Somente o administrador pode excluir leads.");
  await assertLeadAccess(db, actor, leadId);
  return db.$transaction(async (tx) => {
    const lead = await tx.lead.update({ where: { id: leadId }, data: { deletedAt: new Date(), deletedById: actor.id } });
    await tx.timelineEvent.create({ data: { leadId, type: "EXCLUIDO", actorId: actor.id, message: "Lead excluído pelo administrador" } });
    await audit(tx, { actorId: actor.id, action: "lead.deleted", entityType: "Lead", entityId: leadId, summary: `Lead ${lead.company || lead.fullName} excluído (exclusão lógica)`, ip: req.ip, userAgent: req.userAgent });
    return lead;
  });
}
