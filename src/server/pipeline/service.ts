/*
 * Funil (Etapa 8): mover lead entre etapas, ganho/perdido/reabertura e personalização das etapas.
 * Toda alteração grava o dado, a linha do tempo e a auditoria na MESMA transação.
 */
import { z } from "zod";
import type { PrismaClient, StageType } from "@/generated/prisma/client";
import { audit } from "../audit";
import { assertLeadAccess, assertPipelineEditable, countLeadsInStage } from "../data/access";
import { DomainError } from "../errors";
import { assertCan, type Actor } from "../permissions/policy";

type Db = PrismaClient;
type Req = { ip: string; userAgent: string | null };


const moveSchema = z.object({
  lossReasonId: z.string().trim().optional().transform((v) => v || null),
  lossNote: z.string().trim().max(500, "Máximo de 500 caracteres.").optional().transform((v) => v || null),
});
export type MoveOptions = z.input<typeof moveSchema>;

const STATUS_OF: Record<StageType, "OPEN" | "WON" | "LOST"> = { OPEN: "OPEN", WON: "WON", LOST: "LOST" };

/** Move o lead para outra etapa do funil do DONO do lead. Etapa "Perdido" exige motivo padronizado. */
export async function moveLead(db: Db, actor: Actor, leadId: string, stageId: string, raw: MoveOptions, req: Req) {
  assertCan(actor, "lead.move");
  const lead = await assertLeadAccess(db, actor, leadId);
  const opts = moveSchema.parse(raw);
  const [from, to] = await Promise.all([
    db.pipelineStage.findUniqueOrThrow({ where: { id: lead.stageId } }),
    db.pipelineStage.findFirst({ where: { id: stageId, archivedAt: null, pipeline: { ownerId: lead.ownerId } } }),
  ]);
  if (!to) throw new DomainError("Etapa inválida para o funil deste lead.");
  if (to.id === from.id && to.type !== "LOST") return lead;

  let lossReasonId: string | null = null;
  let lossName = "";
  if (to.type === "LOST") {
    if (!opts.lossReasonId) throw new DomainError("Escolha o motivo da perda.", "lossReasonId");
    const reason = await db.lossReason.findFirst({ where: { id: opts.lossReasonId, active: true } });
    if (!reason) throw new DomainError("Escolha um motivo de perda válido.", "lossReasonId");
    lossReasonId = reason.id;
    lossName = reason.name;
  }

  const now = new Date();
  const status = STATUS_OF[to.type];
  const reopening = from.type !== "OPEN" && to.type === "OPEN";
  const kind = to.type === "WON" ? "GANHO" : to.type === "LOST" ? "PERDIDO" : reopening ? "REABERTO" : "ETAPA";
  const message =
    kind === "GANHO" ? `Venda concluída (${from.name} → ${to.name})`
    : kind === "PERDIDO" ? `Perdido. Motivo: ${lossName}${opts.lossNote ? ` — ${opts.lossNote}` : ""}`
    : kind === "REABERTO" ? `Lead reaberto em ${to.name}`
    : `Etapa: ${from.name} → ${to.name}`;
  const action = { GANHO: "lead.won", PERDIDO: "lead.lost", REABERTO: "lead.reopened", ETAPA: "lead.stage_changed" }[kind];
  const name = lead.company || lead.fullName;

  return db.$transaction(async (tx) => {
    const updated = await tx.lead.update({
      where: { id: leadId },
      data: {
        stageId: to.id, status, lastInteractionAt: now,
        closedAt: status === "OPEN" ? null : now,
        lossReasonId, lossNote: to.type === "LOST" ? opts.lossNote : null,
      },
    });
    await tx.timelineEvent.create({ data: { leadId, type: kind, actorId: actor.id, message, data: { de: from.id, para: to.id } } });
    await audit(tx, {
      actorId: actor.id, action, entityType: "Lead", entityId: leadId,
      summary: `${name}: ${message}`, diff: { etapa: { de: from.name, para: to.name }, status: { de: lead.status, para: status } },
      ip: req.ip, userAgent: req.userAgent,
    });
    return updated;
  });
}

/* ── Personalização do funil ── */

const stageInput = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Nome da etapa com no mínimo 2 caracteres.").max(40, "Nome da etapa com no máximo 40 caracteres."),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida."),
});
export const stagesSchema = z.array(stageInput).min(1, "O funil precisa de pelo menos uma etapa em andamento.").max(15, "No máximo 15 etapas em andamento.");
export type StagesInput = z.input<typeof stagesSchema>;

/**
 * Salva as etapas EM ANDAMENTO do funil, na ordem recebida.
 * - etapas novas (sem id) são criadas; as que sumiram da lista são removidas (só se estiverem vazias);
 * - "Venda concluída" e "Perdido" ficam sempre no fim e não podem ser alteradas.
 */
export async function saveStages(db: Db, actor: Actor, ownerId: string, raw: StagesInput, req: Req) {
  const pipeline = await assertPipelineEditable(db, actor, ownerId);
  const input = stagesSchema.parse(raw);
  const open = pipeline.stages.filter((s) => s.type === "OPEN");
  const closing = pipeline.stages.filter((s) => s.type !== "OPEN").sort((a, b) => (a.type === "WON" ? -1 : 1) - (b.type === "WON" ? -1 : 1));

  const names = [...input.map((s) => s.name), ...closing.map((s) => s.name)].map((n) => n.toLocaleLowerCase("pt-BR"));
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  if (dup) throw new DomainError(`Há duas etapas com o nome "${dup}".`);
  const openIds = new Set(open.map((s) => s.id));
  for (const s of input) if (s.id && !openIds.has(s.id)) throw new DomainError("Etapa inválida para este funil.");

  const kept = new Set(input.map((s) => s.id).filter(Boolean));
  const removed = open.filter((s) => !kept.has(s.id));
  for (const s of removed) {
    const n = await countLeadsInStage(db, s.id);
    if (n) throw new DomainError(`Mova ${n === 1 ? "o lead" : `os ${n} leads`} da etapa "${s.name}" antes de removê-la.`);
  }

  const changes: string[] = [];
  const now = new Date();
  await db.$transaction(async (tx) => {
    for (const s of removed) {
      await tx.pipelineStage.update({ where: { id: s.id }, data: { archivedAt: now } });
      changes.push(`removida "${s.name}"`);
    }
    for (const [position, s] of input.entries()) {
      const before = open.find((o) => o.id === s.id);
      if (!before) {
        await tx.pipelineStage.create({ data: { pipelineId: pipeline.id, name: s.name, color: s.color, type: "OPEN", position } });
        changes.push(`criada "${s.name}"`);
        continue;
      }
      if (before.name !== s.name) changes.push(`"${before.name}" → "${s.name}"`);
      else if (before.color !== s.color) changes.push(`cor de "${s.name}"`);
      if (before.position !== position) changes.push(`ordem de "${s.name}"`);
      if (before.name !== s.name || before.color !== s.color || before.position !== position) {
        await tx.pipelineStage.update({ where: { id: before.id }, data: { name: s.name, color: s.color, position } });
      }
    }
    for (const [i, s] of closing.entries()) {
      if (s.position !== input.length + i) await tx.pipelineStage.update({ where: { id: s.id }, data: { position: input.length + i } });
    }
    if (changes.length) {
      await audit(tx, {
        actorId: actor.id, action: "pipeline.updated", entityType: "Funil", entityId: pipeline.id,
        summary: `Funil de ${pipeline.owner.name}: ${[...new Set(changes)].join("; ")}`,
        diff: { etapas: { de: open.sort((a, b) => a.position - b.position).map((s) => s.name), para: input.map((s) => s.name) } },
        ip: req.ip, userAgent: req.userAgent,
      });
    }
  });
  return { changed: changes.length };
}
