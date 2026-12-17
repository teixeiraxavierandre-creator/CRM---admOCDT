import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/db/create-client";
import { hashPassword } from "@/server/auth/password";
import {
  assertLeadAccess, assertPipelineEditable, assertSellerAccess, getLead, getPipeline,
  listActivities, listLeads, listTransfers, listVisibleSellers,
} from "@/server/data/access";
import { ForbiddenError, NotFoundError } from "@/server/errors";
import { can, PERMISSIONS, type Actor } from "@/server/permissions/policy";
import { DEFAULT_STAGES } from "@/server/defaults";

const db = createPrismaClient();
type U = Actor & { email: string };
let admin: U, juliana: U, ana: U, bruno: U, rafael: U, paula: U;
let brunoLeadId: string, paulaLeadId: string;

const actor = async (email: string): Promise<U> => {
  const u = await db.user.findUniqueOrThrow({ where: { email } });
  return { id: u.id, role: u.role, email };
};

beforeAll(async () => {
  [admin, juliana, ana, bruno] = await Promise.all(["marcos", "juliana", "ana", "bruno"].map((n) => actor(`${n}@teste.ocdt`)));
  // Segunda equipe, para provar que um gestor não enxerga a equipe de outro.
  const passwordHash = await hashPassword("SenhaForte123");
  const r = await db.user.upsert({ where: { email: "rafael.gestor2@teste.ocdt" }, update: {}, create: { name: "Rafael Gestor Dois", email: "rafael.gestor2@teste.ocdt", role: "GESTOR", passwordHash, isTestData: true } });
  const p = await db.user.upsert({ where: { email: "paula.vend2@teste.ocdt" }, update: {}, create: { name: "Paula Vendedora Dois", email: "paula.vend2@teste.ocdt", role: "VENDEDOR", managerId: r.id, passwordHash, isTestData: true } });
  const pipeline = await db.pipeline.upsert({ where: { ownerId: p.id }, update: {}, create: { ownerId: p.id, stages: { create: DEFAULT_STAGES.map((s, position) => ({ ...s, position })) } }, include: { stages: true } });
  const lead = await db.lead.create({ data: { fullName: "Lead da equipe 2", ownerId: p.id, stageId: pipeline.stages[0].id, createdById: p.id, isTestData: true } });
  paulaLeadId = lead.id;
  rafael = await actor("rafael.gestor2@teste.ocdt");
  paula = await actor("paula.vend2@teste.ocdt");
  brunoLeadId = (await db.lead.findFirstOrThrow({ where: { ownerId: bruno.id, deletedAt: null } })).id;
});
afterAll(() => db.$disconnect());

describe("matriz de permissões", () => {
  it("somente o Admin exclui leads, gerencia usuários e vê auditoria", () => {
    for (const p of ["lead.delete", "user.manage", "audit.view", "settings.lists"] as const) expect(PERMISSIONS[p]).toEqual(["ADMIN"]);
  });
  it("vendedor não transfere, não vê equipe nem transferências", () => {
    const v = { id: "x", role: "VENDEDOR" } as const;
    expect(can(v, "lead.transfer")).toBe(false);
    expect(can(v, "team.view")).toBe(false);
    expect(can(v, "transfer.view")).toBe(false);
  });
  it("gestor transfere e vê a equipe, mas não administra", () => {
    const g = { id: "x", role: "GESTOR" } as const;
    expect(can(g, "lead.transfer")).toBe(true);
    expect(can(g, "team.view")).toBe(true);
    expect(can(g, "user.manage")).toBe(false);
    expect(can(g, "settings.lists")).toBe(false);
  });
});

describe("vendedor — só enxerga o que é dele", () => {
  it("lista somente os próprios leads", async () => {
    const leads = await listLeads(db, ana);
    expect(leads.length).toBe(await db.lead.count({ where: { ownerId: ana.id, deletedAt: null } }));
    expect(leads.every((l) => l.ownerId === ana.id)).toBe(true);
  });

  it("abrir lead de outro vendedor pelo ID responde 'não encontrado' (igual a ID inexistente)", async () => {
    const other = await getLead(db, ana, brunoLeadId).catch((e) => e);
    const missing = await getLead(db, ana, "id-que-nao-existe").catch((e) => e);
    expect(other).toBeInstanceOf(NotFoundError);
    expect(other.message).toBe(missing.message);
  });

  it("não consegue alterar lead de outro (toda escrita passa por assertLeadAccess)", async () => {
    await expect(assertLeadAccess(db, ana, brunoLeadId)).rejects.toBeInstanceOf(NotFoundError);
    await expect(assertLeadAccess(db, ana, paulaLeadId)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("filtro manipulado não fura o escopo (ownerId de outro vendedor → lista vazia)", async () => {
    expect(await listLeads(db, ana, { ownerId: bruno.id })).toEqual([]);
    expect(await listLeads(db, ana, { q: "Lead da equipe 2" })).toEqual([]);
  });

  it("atividades: só as dos próprios leads", async () => {
    const acts = await listActivities(db, ana);
    const own = new Set((await db.lead.findMany({ where: { ownerId: ana.id }, select: { id: true } })).map((l) => l.id));
    expect(acts.every((a) => own.has(a.leadId))).toBe(true);
  });

  it("funil: vê e edita só o próprio", async () => {
    expect((await getPipeline(db, ana)).ownerId).toBe(ana.id);
    await expect(getPipeline(db, ana, bruno.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(assertPipelineEditable(db, ana, bruno.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(assertPipelineEditable(db, ana, ana.id)).resolves.toBeTruthy();
  });

  it("não vê outros vendedores nem transferências", async () => {
    expect((await listVisibleSellers(db, ana)).map((s) => s.id)).toEqual([ana.id]);
    await expect(assertSellerAccess(db, ana, bruno.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(listTransfers(db, ana)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("gestor — só a própria equipe", () => {
  it("vê os leads dos vendedores dele e nenhum de outra equipe", async () => {
    const leads = await listLeads(db, juliana);
    expect(leads.some((l) => l.ownerId === ana.id)).toBe(true);
    expect(leads.some((l) => l.ownerId === bruno.id)).toBe(true);
    expect(leads.some((l) => l.id === paulaLeadId)).toBe(false);
    await expect(getLead(db, juliana, paulaLeadId)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("o gestor da equipe 2 não vê nada da equipe 1", async () => {
    const leads = await listLeads(db, rafael);
    expect(leads.map((l) => l.id)).toEqual([paulaLeadId]);
    await expect(getLead(db, rafael, brunoLeadId)).rejects.toBeInstanceOf(NotFoundError);
    expect((await listVisibleSellers(db, rafael)).map((s) => s.id)).toEqual([paula.id]);
    await expect(assertSellerAccess(db, rafael, ana.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("vê os funis da equipe, mas não edita (cada vendedor personaliza o seu)", async () => {
    expect((await getPipeline(db, juliana, ana.id)).ownerId).toBe(ana.id);
    await expect(getPipeline(db, juliana, paula.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(assertPipelineEditable(db, juliana, ana.id)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("transferências: só as que envolvem a equipe dele", async () => {
    const list = await listTransfers(db, juliana);
    const team = new Set((await listVisibleSellers(db, juliana, { includeInactive: true })).map((s) => s.id));
    expect(list.every((t) => team.has(t.fromUserId) || team.has(t.toUserId))).toBe(true);
    expect(await listTransfers(db, rafael)).toEqual([]);
  });
});

describe("administrador e leads excluídos", () => {
  it("admin vê todos os leads não excluídos, de todas as equipes", async () => {
    const leads = await listLeads(db, admin);
    expect(leads.length).toBe(await db.lead.count({ where: { deletedAt: null } }));
    expect(leads.some((l) => l.id === paulaLeadId)).toBe(true);
  });

  it("lead excluído some para todos os perfis, inclusive para o dono", async () => {
    const lead = await db.lead.findFirstOrThrow({ where: { ownerId: ana.id, deletedAt: null } });
    await db.lead.update({ where: { id: lead.id }, data: { deletedAt: new Date(), deletedById: admin.id } });
    for (const a of [admin, juliana, ana]) await expect(getLead(db, a, lead.id)).rejects.toBeInstanceOf(NotFoundError);
    await db.lead.update({ where: { id: lead.id }, data: { deletedAt: null, deletedById: null } });
  });
});
