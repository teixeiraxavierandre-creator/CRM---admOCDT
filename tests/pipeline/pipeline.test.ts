import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/db/create-client";
import { dbGuardMessage } from "@/server/db/guard-error";
import { DomainError, ForbiddenError, NotFoundError } from "@/server/errors";
import { createLead } from "@/server/leads/service";
import { moveLead, saveStages } from "@/server/pipeline/service";
import type { Actor } from "@/server/permissions/policy";

const db = createPrismaClient();
const req = { ip: "127.0.0.1", userAgent: "vitest" };
let admin: Actor, juliana: Actor, ana: Actor, bruno: Actor, camila: Actor;
let reasonId: string;

const actor = async (n: string): Promise<Actor> => {
  const u = await db.user.findUniqueOrThrow({ where: { email: `${n}@teste.ocdt` } });
  return { id: u.id, role: u.role };
};
const stages = (ownerId: string) => db.pipelineStage.findMany({ where: { pipeline: { ownerId }, archivedAt: null }, orderBy: { position: "asc" } });
const stageOf = async (ownerId: string, name: string) => (await stages(ownerId)).find((s) => s.name === name)!;
const newLead = (by: Actor, ownerId?: string) => createLead(db, by, { fullName: `Lead funil ${Date.now()}`, ownerId }, req);
async function blocked(op: Promise<unknown>, msg: RegExp) {
  const e = await op.then(() => null, (x) => x);
  expect(e, "o banco deveria recusar").not.toBeNull();
  expect(dbGuardMessage(e) ?? String(e)).toMatch(msg);
}

beforeAll(async () => {
  [admin, juliana, ana, bruno, camila] = await Promise.all(["marcos", "juliana", "ana", "bruno", "camila"].map(actor));
  reasonId = (await db.lossReason.findFirstOrThrow({ where: { active: true } })).id;
});
afterAll(async () => {
  await db.lead.updateMany({ where: { fullName: { startsWith: "Lead funil " } }, data: { isTestData: true } });
  await db.$disconnect();
});

describe("mover lead entre etapas", () => {
  it("move, registra linha do tempo e auditoria com o autor", async () => {
    const l = await newLead(ana);
    const to = await stageOf(ana.id, "Contato realizado");
    await moveLead(db, ana, l.id, to.id, {}, req);
    const after = await db.lead.findUniqueOrThrow({ where: { id: l.id } });
    expect(after.stageId).toBe(to.id);
    expect(after.status).toBe("OPEN");
    const ev = await db.timelineEvent.findFirstOrThrow({ where: { leadId: l.id, type: "ETAPA" } });
    expect(ev.message).toBe("Etapa: Novo lead → Contato realizado");
    expect(await db.auditLog.count({ where: { entityId: l.id, action: "lead.stage_changed", actorId: ana.id } })).toBe(1);
  });

  it("ganho: status WON e data de fechamento", async () => {
    const l = await newLead(ana);
    await moveLead(db, ana, l.id, (await stageOf(ana.id, "Venda concluída")).id, {}, req);
    const after = await db.lead.findUniqueOrThrow({ where: { id: l.id } });
    expect(after.status).toBe("WON");
    expect(after.closedAt).not.toBeNull();
    expect(await db.timelineEvent.count({ where: { leadId: l.id, type: "GANHO" } })).toBe(1);
  });

  it("perdido exige motivo padronizado; grava motivo e comentário", async () => {
    const l = await newLead(ana);
    const lost = await stageOf(ana.id, "Perdido");
    await expect(moveLead(db, ana, l.id, lost.id, {}, req)).rejects.toThrow(/motivo/);
    await expect(moveLead(db, ana, l.id, lost.id, { lossReasonId: "inventado" }, req)).rejects.toThrow(/motivo/);
    await moveLead(db, ana, l.id, lost.id, { lossReasonId: reasonId, lossNote: "Fechou com concorrente" }, req);
    const after = await db.lead.findUniqueOrThrow({ where: { id: l.id } });
    expect(after).toMatchObject({ status: "LOST", lossReasonId: reasonId, lossNote: "Fechou com concorrente" });
    expect(await db.auditLog.count({ where: { entityId: l.id, action: "lead.lost" } })).toBe(1);
  });

  it("reabrir limpa motivo e fechamento", async () => {
    const l = await newLead(ana);
    await moveLead(db, ana, l.id, (await stageOf(ana.id, "Perdido")).id, { lossReasonId: reasonId }, req);
    await moveLead(db, ana, l.id, (await stageOf(ana.id, "Em negociação")).id, {}, req);
    const after = await db.lead.findUniqueOrThrow({ where: { id: l.id } });
    expect(after).toMatchObject({ status: "OPEN", lossReasonId: null, lossNote: null, closedAt: null });
    expect(await db.timelineEvent.count({ where: { leadId: l.id, type: "REABERTO" } })).toBe(1);
  });

  it("não move para etapa do funil de outro vendedor", async () => {
    const l = await newLead(ana);
    await expect(moveLead(db, ana, l.id, (await stageOf(bruno.id, "Contato realizado")).id, {}, req)).rejects.toThrow(DomainError);
  });

  it("vendedor não move lead de outro; gestor move lead da equipe", async () => {
    const l = await newLead(bruno);
    const to = await stageOf(bruno.id, "Proposta enviada");
    await expect(moveLead(db, ana, l.id, to.id, {}, req)).rejects.toThrow(NotFoundError);
    await moveLead(db, juliana, l.id, to.id, {}, req);
    expect((await db.lead.findUniqueOrThrow({ where: { id: l.id } })).stageId).toBe(to.id);
  });
});

describe("personalização do funil", () => {
  it("vendedor renomeia, reordena, cria e remove etapa vazia", async () => {
    const before = (await stages(camila.id)).filter((s) => s.type === "OPEN");
    const empty = [];
    for (const s of before) if (!(await db.lead.count({ where: { stageId: s.id, deletedAt: null } }))) empty.push(s.id);
    const removeId = empty[empty.length - 1];
    const kept = before.filter((s) => s.id !== removeId).reverse();
    const input = [...kept.map((s, i) => ({ id: s.id, name: i === 0 ? "Fechamento" : s.name, color: s.color })), { name: "Follow-up", color: "#d6589c" }];
    await saveStages(db, camila, camila.id, input, req);
    const after = await stages(camila.id);
    expect(after.map((s) => s.name)).toEqual([...input.map((s) => s.name), "Venda concluída", "Perdido"]);
    expect(after.map((s) => s.position)).toEqual(after.map((_, i) => i));
    expect((await db.pipelineStage.findUniqueOrThrow({ where: { id: removeId } })).archivedAt).not.toBeNull();
    const log = await db.auditLog.findFirstOrThrow({ where: { action: "pipeline.updated", actorId: camila.id }, orderBy: { createdAt: "desc" } });
    expect(log.summary).toContain("criada \"Follow-up\"");
  });

  it("não remove etapa com leads", async () => {
    const l = await newLead(ana);
    const open = (await stages(ana.id)).filter((s) => s.type === "OPEN");
    const withoutFirst = open.filter((s) => s.id !== l.stageId).map((s) => ({ id: s.id, name: s.name, color: s.color }));
    await expect(saveStages(db, ana, ana.id, withoutFirst, req)).rejects.toThrow(/Mova/);
  });

  it("recusa nomes repetidos (inclusive com as etapas fixas) e funil vazio", async () => {
    const open = (await stages(ana.id)).filter((s) => s.type === "OPEN").map((s) => ({ id: s.id, name: s.name, color: s.color }));
    await expect(saveStages(db, ana, ana.id, [...open, { name: "perdido", color: "#7b8288" }], req)).rejects.toThrow(/duas etapas/);
    await expect(saveStages(db, ana, ana.id, [], req)).rejects.toThrow();
  });

  it("vendedor não edita o funil de outro; gestor não edita funis; admin edita", async () => {
    const open = (await stages(bruno.id)).filter((s) => s.type === "OPEN").map((s) => ({ id: s.id, name: s.name, color: s.color }));
    await expect(saveStages(db, ana, bruno.id, open, req)).rejects.toThrow(NotFoundError);
    await expect(saveStages(db, juliana, bruno.id, open, req)).rejects.toThrow(ForbiddenError);
    // id de etapa de outro funil é recusado
    await expect(saveStages(db, ana, ana.id, [{ id: open[0].id, name: "Invasão", color: "#7b8288" }], req)).rejects.toThrow(/inválida/);
    await saveStages(db, admin, bruno.id, open.map((s, i) => (i === 0 ? { ...s, name: "Entrada" } : s)), req);
    expect((await stages(bruno.id))[0].name).toBe("Entrada");
  });
});

describe("regras garantidas pelo banco", () => {
  it("status do lead precisa bater com a etapa", async () => {
    const l = await newLead(ana);
    await blocked(db.lead.update({ where: { id: l.id }, data: { status: "WON" } }), /status do lead/);
    await blocked(db.lead.update({ where: { id: l.id }, data: { stageId: (await stageOf(ana.id, "Venda concluída")).id } }), /status do lead/);
  });
  it("perdido sem motivo é recusado", async () => {
    const l = await newLead(ana);
    await blocked(db.lead.update({ where: { id: l.id }, data: { stageId: (await stageOf(ana.id, "Perdido")).id, status: "LOST" } }), /motivo de perda/);
  });
  it("etapa com leads não é removida e etapas finais são fixas", async () => {
    const l = await newLead(ana);
    await blocked(db.pipelineStage.update({ where: { id: l.stageId }, data: { archivedAt: new Date() } }), /mova os leads/);
    const won = await stageOf(ana.id, "Venda concluída");
    await blocked(db.pipelineStage.update({ where: { id: won.id }, data: { type: "OPEN" } }), /fixas/);
    const empty = (await stages(ana.id)).find((s) => s.type === "LOST")!;
    await blocked(db.pipelineStage.update({ where: { id: empty.id }, data: { archivedAt: new Date() } }), /fixas|mova os leads/);
  });
  it("lead não entra em etapa removida", async () => {
    const pipeline = await db.pipeline.findUniqueOrThrow({ where: { ownerId: ana.id } });
    const ghost = await db.pipelineStage.create({ data: { pipelineId: pipeline.id, name: "Removida teste", color: "#7b8288", position: 99, archivedAt: new Date() } });
    const l = await newLead(ana);
    await blocked(db.lead.update({ where: { id: l.id }, data: { stageId: ghost.id } }), /removida/);
  });
});
