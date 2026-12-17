import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/db/create-client";
import { dbGuardMessage } from "@/server/db/guard-error";
import { getLead, listTransfers } from "@/server/data/access";
import { loadLeadDetail, loadWorkspace } from "@/server/data/workspace";
import { DomainError, ForbiddenError, NotFoundError } from "@/server/errors";
import { hashPassword } from "@/server/auth/password";
import { addNote, createActivity, createLead, setActivityDone } from "@/server/leads/service";
import { moveLead, saveStages } from "@/server/pipeline/service";
import { transferLead, transferLeads } from "@/server/transfers/service";
import { DEFAULT_STAGES } from "@/server/defaults";
import type { Actor } from "@/server/permissions/policy";

const db = createPrismaClient();
const req = { ip: "127.0.0.1", userAgent: "vitest" };
let admin: Actor, juliana: Actor, ana: Actor, bruno: Actor, camila: Actor, diego: Actor, outroGestor: Actor, outroVendedor: Actor;
let seq = 0;

const actor = async (n: string): Promise<Actor> => {
  const u = await db.user.findUniqueOrThrow({ where: { email: `${n}@teste.ocdt` } });
  return { id: u.id, role: u.role };
};
const stage = async (ownerId: string, name: string) => db.pipelineStage.findFirstOrThrow({ where: { pipeline: { ownerId }, name, archivedAt: null } });
const newLead = (by: Actor, ownerId?: string) => createLead(db, by, { fullName: `Lead transf ${Date.now()}-${seq++}`, ownerId }, req);

beforeAll(async () => {
  [admin, juliana, ana, bruno, camila, diego] = await Promise.all(["marcos", "juliana", "ana", "bruno", "camila", "diego"].map(actor));
  // Segunda equipe: o gestor de uma equipe não transfere leads da outra.
  const passwordHash = await hashPassword("SenhaForte123");
  const g = await db.user.upsert({ where: { email: "gestor.t9@teste.ocdt" }, update: {}, create: { name: "Gestor Equipe T9", email: "gestor.t9@teste.ocdt", role: "GESTOR", passwordHash, isTestData: true } });
  const v = await db.user.upsert({ where: { email: "vend.t9@teste.ocdt" }, update: {}, create: { name: "Vendedor Equipe T9", email: "vend.t9@teste.ocdt", role: "VENDEDOR", managerId: g.id, passwordHash, isTestData: true } });
  await db.pipeline.upsert({ where: { ownerId: v.id }, update: {}, create: { ownerId: v.id, stages: { create: DEFAULT_STAGES.map((s, position) => ({ ...s, position })) } } });
  outroGestor = { id: g.id, role: "GESTOR" };
  outroVendedor = { id: v.id, role: "VENDEDOR" };
});
afterAll(async () => {
  // Leads criados aqui ficam marcados como dado de teste (o histórico não pode ser apagado).
  await db.lead.updateMany({ where: { fullName: { startsWith: "Lead transf " } }, data: { isTestData: true } });
  await db.$disconnect();
});

describe("transferência de um lead", () => {
  it("o lead inteiro muda de dono, sem cópia, com histórico, anotações e tarefas", async () => {
    const l = await newLead(ana);
    await moveLead(db, ana, l.id, (await stage(ana.id, "Proposta enviada")).id, {}, req);
    await addNote(db, ana, l.id, "Anotação da Ana antes da transferência", req);
    const done = await createActivity(db, ana, l.id, { type: "LIGACAO", title: "Ligação feita", date: "2026-12-15" }, req);
    await setActivityDone(db, ana, done.id, true, req);
    const open1 = await createActivity(db, ana, l.id, { type: "REUNIAO", title: "Reunião futura", date: "2026-12-28" }, req);
    const open2 = await createActivity(db, ana, l.id, { type: "TAREFA", title: "Enviar contrato", date: "2026-12-29" }, req);
    const leadsBefore = await db.lead.count();
    const timelineBefore = await db.timelineEvent.count({ where: { leadId: l.id } });

    const r = await transferLead(db, juliana, l.id, { toUserId: bruno.id, reason: "Redistribuição" }, req);
    expect(r.tasks).toBe(2);

    const after = await db.lead.findUniqueOrThrow({ where: { id: l.id } });
    expect(after.ownerId).toBe(bruno.id);
    expect(after.stageId).toBe((await stage(bruno.id, "Proposta enviada")).id); // mesma etapa no funil do Bruno
    expect(await db.lead.count()).toBe(leadsBefore); // nada duplicado
    // tarefas abertas foram para o Bruno; a concluída continua registrada com quem fez
    const acts = await db.activity.findMany({ where: { leadId: l.id } });
    expect(acts.find((a) => a.id === open1.id)!.assigneeId).toBe(bruno.id);
    expect(acts.find((a) => a.id === open2.id)!.assigneeId).toBe(bruno.id);
    expect(acts.find((a) => a.id === done.id)!.assigneeId).toBe(ana.id);
    // histórico e anotações vieram junto (mesmo lead) + o registro da transferência
    expect(await db.timelineEvent.count({ where: { leadId: l.id } })).toBe(timelineBefore + 1);
    const detail = await loadLeadDetail(db, bruno, l.id);
    expect(detail.notes.map((n) => n.body)).toContain("Anotação da Ana antes da transferência");
    expect(detail.activities).toHaveLength(3);
    expect(detail.timeline[0].type).toBe("TRANSFERENCIA");
    expect(detail.timeline[0].message).toContain("Transferido de Ana Souza para Bruno Costa");
    // registro completo: gestor, vendedor anterior, novo vendedor, etapas, data e hora
    const t = await db.leadTransfer.findFirstOrThrow({ where: { leadId: l.id } });
    expect(t).toMatchObject({ fromUserId: ana.id, toUserId: bruno.id, byUserId: juliana.id, reason: "Redistribuição", activitiesReassigned: 2, toStageId: after.stageId });
    expect(t.createdAt).toBeInstanceOf(Date);
    expect(await db.auditLog.count({ where: { entityId: l.id, action: "lead.transferred", actorId: juliana.id } })).toBe(1);
  });

  it("o vendedor anterior perde o acesso imediatamente", async () => {
    const l = await newLead(ana);
    await createActivity(db, ana, l.id, { type: "LIGACAO", title: "Retornar", date: "2026-12-28" }, req);
    await transferLead(db, juliana, l.id, { toUserId: camila.id }, req);
    await expect(getLead(db, ana, l.id)).rejects.toThrow(NotFoundError);
    await expect(loadLeadDetail(db, ana, l.id)).rejects.toThrow(NotFoundError);
    await expect(addNote(db, ana, l.id, "ainda consigo?", req)).rejects.toThrow(NotFoundError);
    await expect(moveLead(db, ana, l.id, (await stage(camila.id, "Contato realizado")).id, {}, req)).rejects.toThrow(NotFoundError);
    const ws = await loadWorkspace(db, ana);
    expect(ws.leads.some((x) => x.id === l.id)).toBe(false);
    expect(ws.activities.some((a) => a.leadId === l.id)).toBe(false);
    expect((await loadWorkspace(db, camila)).leads.some((x) => x.id === l.id)).toBe(true);
  });

  it("converte a etapa: sem etapa de mesmo nome vai para a primeira; gestor pode escolher outra", async () => {
    // Camila renomeia "Proposta enviada" → o Bruno não tem etapa com o novo nome
    const open = (await db.pipelineStage.findMany({ where: { pipeline: { ownerId: camila.id }, type: "OPEN", archivedAt: null }, orderBy: { position: "asc" } }));
    await saveStages(db, camila, camila.id, open.map((s) => ({ id: s.id, name: s.name === "Proposta enviada" ? "Proposta T9" : s.name, color: s.color })), req);
    const l = await newLead(camila);
    await moveLead(db, camila, l.id, (await stage(camila.id, "Proposta T9")).id, {}, req);
    await transferLead(db, juliana, l.id, { toUserId: bruno.id }, req);
    const firstBruno = await db.pipelineStage.findFirstOrThrow({ where: { pipeline: { ownerId: bruno.id }, type: "OPEN", archivedAt: null }, orderBy: { position: "asc" } });
    expect((await db.lead.findUniqueOrThrow({ where: { id: l.id } })).stageId).toBe(firstBruno.id);

    const l2 = await newLead(camila);
    const chosen = await stage(bruno.id, "Em negociação");
    await transferLead(db, juliana, l2.id, { toUserId: bruno.id, stageId: chosen.id }, req);
    expect((await db.lead.findUniqueOrThrow({ where: { id: l2.id } })).stageId).toBe(chosen.id);
  });

  it("recusa etapa de tipo diferente ou de outro funil", async () => {
    const l = await newLead(ana);
    await expect(transferLead(db, juliana, l.id, { toUserId: bruno.id, stageId: (await stage(bruno.id, "Venda concluída")).id }, req)).rejects.toThrow(/em andamento/);
    await expect(transferLead(db, juliana, l.id, { toUserId: bruno.id, stageId: (await stage(camila.id, "Contato realizado")).id }, req)).rejects.toThrow(/etapa/);
    expect((await db.lead.findUniqueOrThrow({ where: { id: l.id } })).ownerId).toBe(ana.id);
  });

  it("lead ganho continua ganho no funil do novo vendedor", async () => {
    const l = await newLead(ana);
    await moveLead(db, ana, l.id, (await stage(ana.id, "Venda concluída")).id, {}, req);
    await transferLead(db, admin, l.id, { toUserId: bruno.id }, req);
    const after = await db.lead.findUniqueOrThrow({ where: { id: l.id } });
    expect(after.status).toBe("WON");
    expect(after.stageId).toBe((await stage(bruno.id, "Venda concluída")).id);
  });
});

describe("quem pode transferir", () => {
  it("vendedor não transfere (nem o próprio lead)", async () => {
    const l = await newLead(ana);
    await expect(transferLead(db, ana, l.id, { toUserId: bruno.id }, req)).rejects.toThrow(ForbiddenError);
    await expect(transferLeads(db, ana, [l.id], { toUserId: bruno.id }, req)).rejects.toThrow(ForbiddenError);
  });
  it("gestor não transfere lead de outra equipe nem para vendedor de outra equipe", async () => {
    const l = await newLead(ana);
    await expect(transferLead(db, outroGestor, l.id, { toUserId: outroVendedor.id }, req)).rejects.toThrow(NotFoundError);
    await expect(transferLead(db, juliana, l.id, { toUserId: outroVendedor.id }, req)).rejects.toThrow(NotFoundError);
    expect((await db.lead.findUniqueOrThrow({ where: { id: l.id } })).ownerId).toBe(ana.id);
  });
  it("não transfere para vendedor desativado, para quem não é vendedor nem para o próprio dono", async () => {
    const l = await newLead(ana);
    await expect(transferLead(db, admin, l.id, { toUserId: diego.id }, req)).rejects.toThrow(/desativado/);
    await expect(transferLead(db, admin, l.id, { toUserId: juliana.id }, req)).rejects.toThrow(NotFoundError);
    await expect(transferLead(db, admin, l.id, { toUserId: ana.id }, req)).rejects.toThrow(/já é deste vendedor/);
  });
  it("gestor vê só as transferências da equipe", async () => {
    const mine = await listTransfers(db, juliana);
    expect(mine.length).toBeGreaterThan(0);
    expect(await listTransfers(db, outroGestor)).toHaveLength(0);
  });
});

describe("lote e concorrência", () => {
  it("lote transfere todos, com etapa convertida para cada um", async () => {
    const a = await newLead(ana);
    const b = await newLead(ana);
    await moveLead(db, ana, b.id, (await stage(ana.id, "Reunião agendada")).id, {}, req);
    const r = await transferLeads(db, juliana, [a.id, b.id], { toUserId: camila.id, reason: "Férias da Ana" }, req);
    expect(r.count).toBe(2);
    expect((await db.lead.findUniqueOrThrow({ where: { id: b.id } })).stageId).toBe((await stage(camila.id, "Reunião agendada")).id);
    expect(await db.leadTransfer.count({ where: { leadId: { in: [a.id, b.id] }, reason: "Férias da Ana" } })).toBe(2);
  });

  it("lote é tudo ou nada: um lead fora do escopo cancela todos", async () => {
    const a = await newLead(ana);
    const alheio = await newLead(outroVendedor);
    await expect(transferLeads(db, juliana, [a.id, alheio.id], { toUserId: bruno.id }, req)).rejects.toThrow(NotFoundError);
    expect((await db.lead.findUniqueOrThrow({ where: { id: a.id } })).ownerId).toBe(ana.id);
    expect(await db.leadTransfer.count({ where: { leadId: a.id } })).toBe(0);
  });

  it("transferências simultâneas não duplicam nem deixam registros órfãos", async () => {
    const l = await newLead(ana);
    await createActivity(db, ana, l.id, { type: "TAREFA", title: "Tarefa concorrente", date: "2026-12-30" }, req);
    const results = await Promise.allSettled([
      transferLead(db, juliana, l.id, { toUserId: bruno.id }, req),
      transferLead(db, admin, l.id, { toUserId: camila.id }, req),
    ]);
    const ok = results.filter((r) => r.status === "fulfilled").length;
    const final = await db.lead.findUniqueOrThrow({ where: { id: l.id } });
    const transfers = await db.leadTransfer.findMany({ where: { leadId: l.id }, orderBy: { createdAt: "asc" } });
    expect(transfers).toHaveLength(ok);
    expect(transfers.at(-1)!.toUserId).toBe(final.ownerId);
    const open = await db.activity.findMany({ where: { leadId: l.id, doneAt: null } });
    expect(open.every((a) => a.assigneeId === final.ownerId)).toBe(true);
  });
});

describe("regras garantidas pelo banco", () => {
  it("trocar o dono direto no banco, sem registro de transferência, é recusado", async () => {
    const l = await newLead(ana);
    const e = await db.lead.update({ where: { id: l.id }, data: { ownerId: bruno.id, stageId: (await stage(bruno.id, "Novo lead")).id } }).then(() => null, (x) => x);
    expect(dbGuardMessage(e)).toMatch(/transferência registrada/);
  });
  it("registro de transferência não pode ser alterado nem apagado", async () => {
    const t = await db.leadTransfer.findFirstOrThrow();
    expect(dbGuardMessage(await db.leadTransfer.update({ where: { id: t.id }, data: { reason: "x" } }).then(() => null, (x) => x))).toMatch(/não pode ser alterado/);
    expect(dbGuardMessage(await db.leadTransfer.delete({ where: { id: t.id } }).then(() => null, (x) => x))).toMatch(/não pode ser apagado/);
  });
  it("mesmo pulando o sistema, as tarefas em aberto acompanham o novo dono", async () => {
    const l = await newLead(ana);
    await createActivity(db, ana, l.id, { type: "TAREFA", title: "Rede de segurança", date: "2026-12-30" }, req);
    await db.$transaction(async (tx) => {
      await tx.leadTransfer.create({ data: { leadId: l.id, fromUserId: ana.id, toUserId: bruno.id, byUserId: admin.id } });
      await tx.lead.update({ where: { id: l.id }, data: { ownerId: bruno.id, stageId: (await stage(bruno.id, "Novo lead")).id } });
    });
    const open = await db.activity.findMany({ where: { leadId: l.id, doneAt: null } });
    expect(open.every((a) => a.assigneeId === bruno.id)).toBe(true);
  });
  it("erro de domínio claro", () => expect(new DomainError("x")).toBeInstanceOf(Error));
});
