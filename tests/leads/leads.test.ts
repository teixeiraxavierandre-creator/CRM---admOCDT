import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { createPrismaClient } from "@/server/db/create-client";
import { loadLeadDetail, loadWorkspace } from "@/server/data/workspace";
import { DomainError, ForbiddenError, NotFoundError } from "@/server/errors";
import {
  addNote, createActivity, createLead, deleteLead, parseMoneyToCents, setActivityDone, updateLead,
} from "@/server/leads/service";
import { addItem, listAll, renameItem, setItemActive } from "@/server/settings/lists";
import type { Actor } from "@/server/permissions/policy";

const db = createPrismaClient();
const req = { ip: "127.0.0.1", userAgent: "vitest" };
let admin: Actor, juliana: Actor, ana: Actor, bruno: Actor, diego: Actor;
const created: string[] = [];
const TAG = `T7-${Date.now()}`;

const actor = async (n: string): Promise<Actor> => {
  const u = await db.user.findUniqueOrThrow({ where: { email: `${n}@teste.ocdt` } });
  return { id: u.id, role: u.role };
};
const newLead = async (by: Actor, extra: Record<string, string> = {}) => {
  const l = await createLead(db, by, { fullName: `Lead ${TAG}`, company: `Empresa ${TAG}`, value: "1.500,00", ...extra }, req);
  created.push(l.id);
  return l;
};

beforeAll(async () => {
  [admin, juliana, ana, bruno, diego] = await Promise.all(["marcos", "juliana", "ana", "bruno", "diego"].map(actor));
});
afterAll(async () => {
  // Marca o que o teste criou como dado de teste (o banco não permite apagar a auditoria).
  await db.lead.updateMany({ where: { id: { in: created } }, data: { isTestData: true } });
  await db.$disconnect();
});

describe("valor em reais", () => {
  it("aceita formatos brasileiros e simples", () => {
    expect(parseMoneyToCents("1.500,00")).toBe(150000);
    expect(parseMoneyToCents("R$ 2.345,6")).toBe(234560);
    expect(parseMoneyToCents("1234.5")).toBe(123450);
    expect(parseMoneyToCents("")).toBe(0);
  });
  it("recusa valor negativo ou inválido", () => {
    expect(() => parseMoneyToCents("-10")).toThrow(DomainError);
    expect(() => parseMoneyToCents("abc")).toThrow(DomainError);
  });
});

describe("cadastro de lead", () => {
  it("vendedor cria sempre para si mesmo, mesmo tentando outro dono", async () => {
    const l = await newLead(ana, { ownerId: bruno.id });
    expect(l.ownerId).toBe(ana.id);
    expect(l.valueCents).toBe(150000);
    expect(l.isTestData).toBe(false);
    const firstStage = await db.pipelineStage.findFirstOrThrow({ where: { pipeline: { ownerId: ana.id }, type: "OPEN" }, orderBy: { position: "asc" } });
    expect(l.stageId).toBe(firstStage.id);
  });

  it("grava linha do tempo e auditoria com o autor", async () => {
    const l = await newLead(ana);
    const ev = await db.timelineEvent.findMany({ where: { leadId: l.id } });
    expect(ev.map((e) => e.type)).toEqual(["CRIADO"]);
    expect(ev[0].actorId).toBe(ana.id);
    const log = await db.auditLog.findFirstOrThrow({ where: { entityId: l.id, action: "lead.created" } });
    expect(log.actorId).toBe(ana.id);
    expect(log.ip).toBe("127.0.0.1");
  });

  it("gestor cria para vendedor da equipe e precisa escolher o vendedor", async () => {
    const l = await newLead(juliana, { ownerId: bruno.id });
    expect(l.ownerId).toBe(bruno.id);
    await expect(createLead(db, juliana, { fullName: "Sem dono" }, req)).rejects.toThrow(DomainError);
  });

  it("não atribui a vendedor desativado nem a quem não é vendedor", async () => {
    await expect(createLead(db, admin, { fullName: "Lead X", ownerId: diego.id }, req)).rejects.toThrow(/desativado/);
    await expect(createLead(db, admin, { fullName: "Lead X", ownerId: juliana.id }, req)).rejects.toThrow();
  });

  it("valida os campos (nome, e-mail, UF, origem)", async () => {
    await expect(createLead(db, ana, { fullName: "A" }, req)).rejects.toThrow(ZodError);
    await expect(createLead(db, ana, { fullName: "Ok", email: "nao-e-email" }, req)).rejects.toThrow(ZodError);
    await expect(createLead(db, ana, { fullName: "Ok", state: "XX" }, req)).rejects.toThrow(ZodError);
    await expect(createLead(db, ana, { fullName: "Ok", sourceId: "inexistente" }, req)).rejects.toThrow(/origem/);
  });
});

describe("edição, anotação e exclusão", () => {
  it("edição registra só o que mudou (linha do tempo + auditoria com diff)", async () => {
    const l = await newLead(ana);
    await updateLead(db, ana, l.id, { fullName: l.fullName, company: l.company ?? "", value: "2.000,00", city: "Curitiba", state: "PR" }, req);
    const after = await db.lead.findUniqueOrThrow({ where: { id: l.id } });
    expect(after.valueCents).toBe(200000);
    expect(after.city).toBe("Curitiba");
    const ev = await db.timelineEvent.findFirstOrThrow({ where: { leadId: l.id, type: "EDITADO" } });
    expect(ev.message).toContain("Valor");
    expect(ev.message).toContain("Cidade");
    const log = await db.auditLog.findFirstOrThrow({ where: { entityId: l.id, action: "lead.updated" } });
    expect(log.diff).toMatchObject({ valueCents: { de: 150000, para: 200000 } });
  });

  it("salvar sem mudanças não gera registro", async () => {
    const l = await newLead(ana);
    await updateLead(db, ana, l.id, { fullName: l.fullName, company: l.company ?? "", value: "1500" }, req);
    expect(await db.timelineEvent.count({ where: { leadId: l.id, type: "EDITADO" } })).toBe(0);
  });

  it("vendedor não edita, anota nem agenda em lead de outro vendedor", async () => {
    const l = await newLead(bruno);
    await expect(updateLead(db, ana, l.id, { fullName: "Invasão" }, req)).rejects.toThrow(NotFoundError);
    await expect(addNote(db, ana, l.id, "invasão", req)).rejects.toThrow(NotFoundError);
    await expect(createActivity(db, ana, l.id, { type: "LIGACAO", title: "Invasão", date: "2026-12-20" }, req)).rejects.toThrow(NotFoundError);
    await expect(loadLeadDetail(db, ana, l.id)).rejects.toThrow(NotFoundError);
  });

  it("anotação grava nota, linha do tempo e atualiza a última interação", async () => {
    const l = await newLead(ana);
    await addNote(db, ana, l.id, "Cliente pediu proposta até sexta.", req);
    const d = await loadLeadDetail(db, ana, l.id);
    expect(d.notes[0].body).toBe("Cliente pediu proposta até sexta.");
    expect(d.notes[0].authorName).toBeTruthy();
    expect(d.timeline.some((t) => t.type === "NOTA")).toBe(true);
    await expect(addNote(db, ana, l.id, "   ", req)).rejects.toThrow();
  });

  it("somente o Admin exclui; o lead some das telas mas fica no banco", async () => {
    const l = await newLead(ana);
    await expect(deleteLead(db, ana, l.id, req)).rejects.toThrow(ForbiddenError);
    await expect(deleteLead(db, juliana, l.id, req)).rejects.toThrow(ForbiddenError);
    await deleteLead(db, admin, l.id, req);
    const row = await db.lead.findUniqueOrThrow({ where: { id: l.id } });
    expect(row.deletedAt).not.toBeNull();
    expect(row.deletedById).toBe(admin.id);
    expect((await loadWorkspace(db, ana)).leads.some((x) => x.id === l.id)).toBe(false);
    expect((await loadWorkspace(db, admin)).leads.some((x) => x.id === l.id)).toBe(false);
    await expect(loadLeadDetail(db, admin, l.id)).rejects.toThrow(NotFoundError);
    expect(await db.auditLog.count({ where: { entityId: l.id, action: "lead.deleted", actorId: admin.id } })).toBe(1);
  });
});

describe("atividades", () => {
  it("o responsável é sempre o dono do lead, mesmo quando o gestor agenda", async () => {
    const l = await newLead(juliana, { ownerId: bruno.id });
    const a = await createActivity(db, juliana, l.id, { type: "REUNIAO", title: "Apresentar proposta", date: "2026-12-22", time: "14:30" }, req);
    expect(a.assigneeId).toBe(bruno.id);
    expect(a.createdById).toBe(juliana.id);
    expect(a.dueAt.toISOString()).toBe("2026-12-22T17:30:00.000Z"); // 14:30 em Brasília
  });

  it("concluir e reabrir registram na linha do tempo; outro vendedor não consegue", async () => {
    const l = await newLead(ana);
    const a = await createActivity(db, ana, l.id, { type: "LIGACAO", title: "Ligar", date: "2026-12-18" }, req);
    await expect(setActivityDone(db, bruno, a.id, true, req)).rejects.toThrow(NotFoundError);
    await setActivityDone(db, ana, a.id, true, req);
    expect((await db.activity.findUniqueOrThrow({ where: { id: a.id } })).doneAt).not.toBeNull();
    await setActivityDone(db, ana, a.id, false, req);
    expect((await db.activity.findUniqueOrThrow({ where: { id: a.id } })).doneAt).toBeNull();
    const types = (await db.timelineEvent.findMany({ where: { leadId: l.id }, orderBy: { createdAt: "asc" } })).map((e) => e.type);
    expect(types).toEqual(["CRIADO", "ATIVIDADE_CRIADA", "ATIVIDADE_CONCLUIDA", "REABERTO"]);
  });

  it("valida tipo, título e data", async () => {
    const l = await newLead(ana);
    await expect(createActivity(db, ana, l.id, { type: "X" as never, title: "Ok", date: "2026-12-18" }, req)).rejects.toThrow(ZodError);
    await expect(createActivity(db, ana, l.id, { type: "TAREFA", title: "", date: "2026-12-18" }, req)).rejects.toThrow(ZodError);
    await expect(createActivity(db, ana, l.id, { type: "TAREFA", title: "Ok", date: "18/12/2026" }, req)).rejects.toThrow(ZodError);
  });
});

describe("espaço de trabalho entregue ao navegador", () => {
  it("vendedor recebe só os próprios leads, atividades e funil", async () => {
    const ws = await loadWorkspace(db, ana);
    expect(ws.leads.length).toBeGreaterThan(0);
    expect(ws.leads.every((l) => l.ownerId === ana.id)).toBe(true);
    expect(ws.stages.every((s) => s.ownerId === ana.id)).toBe(true);
    const leadIds = new Set(ws.leads.map((l) => l.id));
    expect(ws.activities.every((a) => leadIds.has(a.leadId))).toBe(true);
    expect(ws.users.some((u) => u.id === bruno.id)).toBe(false);
  });
  it("não expõe hash de senha", async () => {
    const ws = await loadWorkspace(db, admin);
    expect(JSON.stringify(ws)).not.toMatch(/passwordHash|\$argon2/);
  });
});

describe("listas configuráveis (Admin)", () => {
  it("somente o Admin edita origens, serviços e motivos de perda", async () => {
    for (const who of [juliana, ana]) {
      await expect(listAll(db, who, "sources")).rejects.toThrow(ForbiddenError);
      await expect(addItem(db, who, "sources", "Invasão", req)).rejects.toThrow(ForbiddenError);
    }
  });
  it("adiciona, renomeia, desativa e reativa com auditoria", async () => {
    const item = await addItem(db, admin, "services", `Serviço ${TAG}`, req);
    await expect(addItem(db, admin, "services", `Serviço ${TAG}`, req)).rejects.toThrow(/Já existe/);
    await renameItem(db, admin, "services", item.id, `Serviço ${TAG} v2`, req);
    await setItemActive(db, admin, "services", item.id, false, req);
    // desativado não pode ser escolhido em lead novo
    await expect(createLead(db, ana, { fullName: "Com serviço inativo", serviceId: item.id }, req)).rejects.toThrow(/serviço/);
    expect((await loadWorkspace(db, ana)).services.some((s) => s.id === item.id)).toBe(false);
    await setItemActive(db, admin, "services", item.id, true, req);
    const actions = (await db.auditLog.findMany({ where: { entityId: item.id }, orderBy: { createdAt: "asc" } })).map((a) => a.action);
    expect(actions).toEqual(["settings.list_item_added", "settings.list_item_renamed", "settings.list_item_disabled", "settings.list_item_enabled"]);
  });
  it("lead que já usava um item desativado continua salvando normalmente", async () => {
    const item = await addItem(db, admin, "sources", `Origem ${TAG}`, req);
    const l = await newLead(ana, { sourceId: item.id });
    await setItemActive(db, admin, "sources", item.id, false, req);
    await updateLead(db, ana, l.id, { fullName: l.fullName, company: l.company ?? "", value: "1500", sourceId: item.id, city: "Recife" }, req);
    expect((await db.lead.findUniqueOrThrow({ where: { id: l.id } })).city).toBe("Recife");
  });
});
