import { execSync } from "node:child_process";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/db/create-client";

const db = createPrismaClient();
afterAll(() => db.$disconnect());

describe("Etapa 4 — banco de dados local", () => {
  it("carrega as listas padrão (motivos de perda, origens, serviços)", async () => {
    expect(await db.lossReason.count()).toBe(7);
    expect(await db.leadSource.count()).toBeGreaterThan(0);
    expect(await db.service.count()).toBeGreaterThan(0);
  });

  it("cada vendedor tem exatamente um funil, com uma etapa de ganho e uma de perda", async () => {
    const sellers = await db.user.findMany({
      where: { role: "VENDEDOR" },
      include: { pipeline: { include: { stages: true } } },
    });
    expect(sellers.length).toBeGreaterThan(0);
    for (const s of sellers) {
      expect(s.pipeline, `${s.name} sem funil`).not.toBeNull();
      const types = s.pipeline!.stages.map((st) => st.type);
      expect(types.filter((t) => t === "WON")).toHaveLength(1);
      expect(types.filter((t) => t === "LOST")).toHaveLength(1);
    }
  });

  it("gestores e admins não têm funil próprio; todo vendedor tem gestor", async () => {
    expect(await db.pipeline.count({ where: { owner: { role: { not: "VENDEDOR" } } } })).toBe(0);
    expect(await db.user.count({ where: { role: "VENDEDOR", managerId: null } })).toBe(0);
  });

  it("a etapa de cada lead pertence ao funil do seu dono, e o status bate com a etapa", async () => {
    const leads = await db.lead.findMany({ include: { stage: { include: { pipeline: true } } } });
    expect(leads.length).toBeGreaterThan(0);
    for (const l of leads) {
      expect(l.stage.pipeline.ownerId).toBe(l.ownerId);
      expect(l.status).toBe(l.stage.type);
      if (l.status === "LOST") expect(l.lossReasonId).not.toBeNull();
    }
  });

  it("todos os registros de teste estão identificados", async () => {
    expect(await db.user.count({ where: { isTestData: false } })).toBe(0);
    expect(await db.lead.count({ where: { isTestData: false } })).toBe(0);
    const emails = await db.user.findMany({ select: { email: true } });
    for (const { email } of emails) expect(email.endsWith("@teste.ocdt")).toBe(true);
  });

  it("senhas ficam guardadas só como hash Argon2id (nunca em texto)", async () => {
    const users = await db.user.findMany({ select: { passwordHash: true } });
    for (const u of users) expect(u.passwordHash.startsWith("$argon2id$")).toBe(true);
  });

  it("o banco recusa e-mail duplicado", async () => {
    const any = await db.user.findFirstOrThrow();
    await expect(
      db.user.create({ data: { name: "Duplicado", email: any.email, passwordHash: "!", role: "VENDEDOR" } }),
    ).rejects.toThrow();
  });

  it("o banco recusa lead com dono inexistente (chaves estrangeiras ativas)", async () => {
    const stage = await db.pipelineStage.findFirstOrThrow();
    const creator = await db.user.findFirstOrThrow();
    await expect(
      db.lead.create({ data: { fullName: "Órfão", ownerId: "nao-existe", stageId: stage.id, createdById: creator.id } }),
    ).rejects.toThrow();
  });

  it("o banco impede apagar um usuário que possui leads (histórico preservado)", async () => {
    const lead = await db.lead.findFirstOrThrow();
    await expect(db.user.delete({ where: { id: lead.ownerId } })).rejects.toThrow();
  });

  it("transação desfaz tudo se algo falhar no meio (base da transferência segura)", async () => {
    const lead = await db.lead.findFirstOrThrow({ where: { status: "OPEN" } });
    const other = await db.user.findFirstOrThrow({ where: { role: "VENDEDOR", id: { not: lead.ownerId } } });
    const otherStage = await db.pipelineStage.findFirstOrThrow({ where: { pipeline: { ownerId: other.id }, type: "OPEN" } });
    await expect(
      db.$transaction(async (tx) => {
        await tx.leadTransfer.create({ data: { leadId: lead.id, fromUserId: lead.ownerId, toUserId: other.id, byUserId: lead.ownerId } });
        await tx.lead.update({ where: { id: lead.id }, data: { ownerId: other.id, stageId: otherStage.id } });
        throw new Error("falha simulada");
      }),
    ).rejects.toThrow("falha simulada");
    const after = await db.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(after.ownerId).toBe(lead.ownerId);
    expect(await db.leadTransfer.count({ where: { leadId: lead.id, toUserId: other.id, byUserId: lead.ownerId } })).toBe(0);
  });

  it("os dados continuam salvos após fechar e reabrir a conexão", async () => {
    const created = await db.note.create({
      data: {
        body: "Persistência: teste",
        leadId: (await db.lead.findFirstOrThrow()).id,
        authorId: (await db.user.findFirstOrThrow()).id,
      },
    });
    const fresh = createPrismaClient();
    const found = await fresh.note.findUnique({ where: { id: created.id } });
    await fresh.$disconnect();
    expect(found?.body).toBe("Persistência: teste");
  });

  it("rodar o seed de novo não duplica nada", async () => {
    const before = await Promise.all([db.user.count(), db.lead.count(), db.lossReason.count()]);
    execSync("npx tsx prisma/seed.ts", { env: { ...process.env, DATABASE_URL: "file:./prisma/test.db" }, stdio: "pipe" });
    const after = await Promise.all([db.user.count(), db.lead.count(), db.lossReason.count()]);
    expect(after).toEqual(before);
  });
});
