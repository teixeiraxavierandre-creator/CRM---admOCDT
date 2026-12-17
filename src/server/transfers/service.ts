/*
 * Transferência de leads (Etapa 9).
 * - O lead NÃO é copiado: um único UPDATE troca o dono (e a etapa, convertida para o funil do novo vendedor).
 *   Histórico, anotações e atividades continuam ligados ao mesmo lead, então vão junto.
 * - As tarefas em aberto passam para o novo vendedor; as concluídas guardam quem as fez.
 * - O vendedor anterior perde o acesso na hora: todo acesso é filtrado pelo dono atual, a cada requisição.
 * - Tudo numa transação: lead, tarefas, registro de transferência, linha do tempo e auditoria.
 *   Se dois gestores transferirem o mesmo lead ao mesmo tempo, só um vence (o outro recebe erro).
 */
import { z } from "zod";
import type { PrismaClient } from "@/generated/prisma/client";
import { suggestStage } from "@/lib/transfer";
import { audit } from "../audit";
import { assertLeadAccess, assertSellerAccess } from "../data/access";
import { DomainError } from "../errors";
import { assertCan, type Actor } from "../permissions/policy";

type Db = PrismaClient;
type Tx = Parameters<Parameters<Db["$transaction"]>[0]>[0];
type Req = { ip: string; userAgent: string | null };

const transferSchema = z.object({
  toUserId: z.string().trim().min(1, "Escolha o novo vendedor."),
  stageId: z.string().trim().optional().transform((v) => v || null),
  reason: z.string().trim().max(300, "Máximo de 300 caracteres.").optional().transform((v) => v || null),
});
export type TransferInput = z.input<typeof transferSchema>;

async function targetSeller(db: Db, actor: Actor, toUserId: string) {
  const to = await assertSellerAccess(db, actor, toUserId);
  if (!to.active) throw new DomainError("Este vendedor está desativado.", "toUserId");
  return to;
}

async function stagesOf(db: Db, ownerId: string) {
  const rows = await db.pipelineStage.findMany({ where: { pipeline: { ownerId }, archivedAt: null }, orderBy: { position: "asc" } });
  return rows.map((s) => ({ id: s.id, name: s.name, type: s.type, order: s.position }));
}

/** Executa UMA transferência dentro de uma transação já aberta. */
type Plan = { leadId: string; leadName: string; fromId: string; fromName: string; toId: string; toName: string; fromStage: { id: string; name: string }; toStage: { id: string; name: string }; reason: string | null };

async function applyTransfer(tx: Tx, actor: Actor, p: Plan, req: Req) {
  // Ordem importa: o banco só aceita a troca de dono se o registro de transferência já existir.
  const tasks = await tx.activity.updateMany({ where: { leadId: p.leadId, doneAt: null }, data: { assigneeId: p.toId } });
  const transfer = await tx.leadTransfer.create({
    data: { leadId: p.leadId, fromUserId: p.fromId, toUserId: p.toId, byUserId: actor.id, fromStageId: p.fromStage.id, toStageId: p.toStage.id, reason: p.reason, activitiesReassigned: tasks.count },
  });
  // Só troca o dono se ele ainda for o mesmo (evita transferência dupla/concorrente).
  const moved = await tx.lead.updateMany({ where: { id: p.leadId, ownerId: p.fromId, deletedAt: null }, data: { ownerId: p.toId, stageId: p.toStage.id } });
  if (moved.count !== 1) throw new DomainError(`O lead ${p.leadName} foi alterado por outra pessoa. Atualize a página e tente de novo.`);
  const stagePart = p.fromStage.name === p.toStage.name ? `Etapa mantida: ${p.toStage.name}` : `Etapa: ${p.fromStage.name} → ${p.toStage.name}`;
  const message = [
    `Transferido de ${p.fromName} para ${p.toName}`,
    stagePart,
    tasks.count ? `${tasks.count} tarefa${tasks.count > 1 ? "s" : ""} em aberto reatribuída${tasks.count > 1 ? "s" : ""}` : "Nenhuma tarefa em aberto",
    p.reason ? `Motivo: ${p.reason}` : null,
  ].filter(Boolean).join(". ");
  await tx.timelineEvent.create({ data: { leadId: p.leadId, type: "TRANSFERENCIA", actorId: actor.id, message, data: { transferId: transfer.id } } });
  await audit(tx, {
    actorId: actor.id, action: "lead.transferred", entityType: "Lead", entityId: p.leadId,
    summary: `${p.leadName}: ${message}`,
    diff: { dono: { de: p.fromName, para: p.toName }, etapa: { de: p.fromStage.name, para: p.toStage.name }, tarefas: tasks.count },
    ip: req.ip, userAgent: req.userAgent,
  });
  return { transfer, tasks: tasks.count };
}

/** Transfere um lead. A etapa de destino pode ser escolhida; sem escolha, usa a sugestão (mesmo nome). */
export async function transferLead(db: Db, actor: Actor, leadId: string, raw: TransferInput, req: Req) {
  assertCan(actor, "lead.transfer", "Somente o gestor ou o administrador podem transferir leads.");
  const input = transferSchema.parse(raw);
  const lead = await assertLeadAccess(db, actor, leadId);
  const to = await targetSeller(db, actor, input.toUserId);
  if (to.id === lead.ownerId) throw new DomainError("O lead já é deste vendedor.", "toUserId");

  const [from, fromStage, target] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: lead.ownerId }, select: { id: true, name: true } }),
    db.pipelineStage.findUniqueOrThrow({ where: { id: lead.stageId } }),
    stagesOf(db, to.id),
  ]);
  const toStage = input.stageId ? target.find((s) => s.id === input.stageId) : suggestStage(fromStage, target);
  if (!toStage) throw new DomainError("Escolha uma etapa do funil do novo vendedor.", "stageId");
  if (toStage.type !== fromStage.type) {
    throw new DomainError(
      fromStage.type === "OPEN" ? "Lead em andamento precisa ir para uma etapa em andamento." : `Lead ${fromStage.type === "WON" ? "ganho" : "perdido"} precisa ir para a etapa "${fromStage.name}" do novo funil.`,
      "stageId",
    );
  }

  return db.$transaction((tx) =>
    applyTransfer(tx, actor, {
      leadId, leadName: lead.company || lead.fullName, fromId: from.id, fromName: from.name, toId: to.id, toName: to.name,
      fromStage: { id: fromStage.id, name: fromStage.name }, toStage, reason: input.reason,
    }, req),
  );
}

/**
 * Transferência em lote (ex.: vendedor saiu da empresa). Tudo ou nada: se um lead falhar, nenhum é transferido.
 * A etapa de cada lead é convertida pela regra de sugestão.
 */
export async function transferLeads(db: Db, actor: Actor, leadIds: string[], raw: Omit<TransferInput, "stageId">, req: Req) {
  assertCan(actor, "lead.transfer", "Somente o gestor ou o administrador podem transferir leads.");
  const input = transferSchema.parse({ ...raw, stageId: "" });
  const ids = [...new Set(leadIds.map(String))];
  if (!ids.length) throw new DomainError("Selecione pelo menos um lead.");
  if (ids.length > 500) throw new DomainError("Transfira no máximo 500 leads por vez.");
  const to = await targetSeller(db, actor, input.toUserId);
  const target = await stagesOf(db, to.id);

  const plans: Plan[] = [];
  for (const id of ids) {
    const lead = await assertLeadAccess(db, actor, id);
    if (lead.ownerId === to.id) continue; // já é dele: nada a fazer
    const [from, fromStage] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: lead.ownerId }, select: { id: true, name: true } }),
      db.pipelineStage.findUniqueOrThrow({ where: { id: lead.stageId } }),
    ]);
    const toStage = suggestStage(fromStage, target);
    if (!toStage) throw new DomainError(`O funil de ${to.name} não tem etapa compatível para ${lead.company || lead.fullName}.`);
    plans.push({ leadId: id, leadName: lead.company || lead.fullName, fromId: from.id, fromName: from.name, toId: to.id, toName: to.name, fromStage: { id: fromStage.id, name: fromStage.name }, toStage, reason: input.reason });
  }
  if (!plans.length) throw new DomainError(`Os leads selecionados já são de ${to.name}.`);

  const results = await db.$transaction(async (tx) => {
    const out = [];
    for (const p of plans) out.push(await applyTransfer(tx, actor, p, req));
    return out;
  });
  return { count: results.length, tasks: results.reduce((a, r) => a + r.tasks, 0), skipped: ids.length - plans.length };
}
