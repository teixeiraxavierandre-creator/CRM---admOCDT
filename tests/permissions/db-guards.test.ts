import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/db/create-client";
import { dbGuardMessage } from "@/server/db/guard-error";

/** Travas gravadas no próprio banco (triggers): valem mesmo se alguém pular as regras do sistema. */
const db = createPrismaClient();
afterAll(() => db.$disconnect());

/** Espera que a gravação seja recusada por uma trava do banco com a mensagem indicada. */
async function blocked(op: Promise<unknown>, msg: RegExp) {
  const err = await op.then(() => null, (e) => e);
  expect(err, "a gravação deveria ter sido recusada").not.toBeNull();
  expect(dbGuardMessage(err)).toMatch(msg);
}

const user = (email: string) => db.user.findUniqueOrThrow({ where: { email } });
const firstStage = async (ownerId: string) => db.pipelineStage.findFirstOrThrow({ where: { pipeline: { ownerId }, type: "OPEN" } });

describe("travas no banco de dados", () => {
  it("recusa lead cujo dono não é vendedor", async () => {
    const [gestor, ana] = await Promise.all([user("juliana@teste.ocdt"), user("ana@teste.ocdt")]);
    await blocked(db.lead.create({ data: { fullName: "x", ownerId: gestor.id, stageId: (await firstStage(ana.id)).id, createdById: gestor.id } }), /precisa ser um vendedor|funil do dono/);
  });

  it("recusa lead numa etapa do funil de OUTRO vendedor", async () => {
    const [ana, bruno] = await Promise.all([user("ana@teste.ocdt"), user("bruno@teste.ocdt")]);
    await blocked(db.lead.create({ data: { fullName: "x", ownerId: ana.id, stageId: (await firstStage(bruno.id)).id, createdById: ana.id } }), /funil do dono/);
  });

  it("recusa mover lead para a etapa de outro vendedor, mesmo direto no banco", async () => {
    const [ana, bruno] = await Promise.all([user("ana@teste.ocdt"), user("bruno@teste.ocdt")]);
    // Lead em andamento: assim a única regra violada é a do funil do dono.
    const lead = await db.lead.findFirstOrThrow({ where: { ownerId: ana.id, status: "OPEN" } });
    await blocked(db.lead.update({ where: { id: lead.id }, data: { stageId: (await firstStage(bruno.id)).id } }), /funil do dono/);
    await blocked(db.lead.update({ where: { id: lead.id }, data: { ownerId: bruno.id } }), /funil do dono|transferência registrada/);
  });

  it("recusa funil para quem não é vendedor", async () => {
    const gestor = await user("juliana@teste.ocdt");
    await blocked(db.pipeline.create({ data: { ownerId: gestor.id } }), /pertencer a um vendedor/);
  });

  it("recusa mudar o perfil de vendedor que tem leads, mesmo direto no banco", async () => {
    const ana = await user("ana@teste.ocdt");
    await blocked(db.user.update({ where: { id: ana.id }, data: { role: "GESTOR" } }), /transfira os leads/);
  });

  it("recusa tarefa em aberto atribuída a quem não é o dono do lead", async () => {
    const [ana, bruno] = await Promise.all([user("ana@teste.ocdt"), user("bruno@teste.ocdt")]);
    const lead = await db.lead.findFirstOrThrow({ where: { ownerId: ana.id } });
    await blocked(db.activity.create({ data: { leadId: lead.id, type: "TAREFA", title: "x", dueAt: new Date(), assigneeId: bruno.id, createdById: bruno.id } }), /dono do lead/);
  });

  it("auditoria não pode ser alterada nem apagada", async () => {
    const log = await db.auditLog.findFirstOrThrow();
    await blocked(db.auditLog.update({ where: { id: log.id }, data: { summary: "adulterado" } }), /não pode ser alterado/);
    await blocked(db.auditLog.delete({ where: { id: log.id } }), /não pode ser apagado/);
    await blocked(db.$executeRawUnsafe(`DELETE FROM "AuditLog"`), /não pode ser apagado/);
  });

  it("linha do tempo e transferências não podem ser alteradas", async () => {
    const ev = await db.timelineEvent.findFirstOrThrow();
    await blocked(db.timelineEvent.update({ where: { id: ev.id }, data: { message: "x" } }), /linha do tempo/);
    const tr = await db.leadTransfer.findFirstOrThrow();
    await blocked(db.leadTransfer.update({ where: { id: tr.id }, data: { reason: "x" } }), /transferência/);
  });
});
