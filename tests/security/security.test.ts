/*
 * Etapa 11 — testes de segurança: tentativas de acesso indevido (IDOR), permissões por perfil,
 * trilha de auditoria das ações principais e imutabilidade do registro.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/db/create-client";
import { csvCell, diffIds, diffRows, shortUserAgent } from "@/lib/audit-format";
import { hashPassword } from "@/server/auth/password";
import { auditWhere, exportAuditLogs, getLead, leadExists, listAuditActors, resolveAuditNames, searchAuditLogs } from "@/server/data/access";
import { loadLeadDetail } from "@/server/data/workspace";
import { getDashboard } from "@/server/dashboard/service";
import { DEFAULT_STAGES } from "@/server/defaults";
import { ForbiddenError, NotFoundError } from "@/server/errors";
import { addNote, createActivity, createLead, deleteLead, parseMoneyToCents, setActivityDone, updateLead } from "@/server/leads/service";
import { PERMISSIONS, type Actor } from "@/server/permissions/policy";
import { moveLead, saveStages } from "@/server/pipeline/service";
import { recordDenied, shouldRecord } from "@/server/security";
import { addItem } from "@/server/settings/lists";
import { transferLead } from "@/server/transfers/service";
import { createUser, resetUserPassword, setUserActive, updateUser } from "@/server/users/service";
import type { SessionUser } from "@/server/auth/session-user";

const db = createPrismaClient();
const req = { ip: "10.0.0.11", userAgent: "vitest-seguranca" };
let admin: SessionUser, juliana: Actor, ana: SessionUser, bruno: Actor, outroGestor: Actor;
let seq = 0;

const sessionUser = async (n: string): Promise<SessionUser> => {
  const u = await db.user.findUniqueOrThrow({ where: { email: `${n}@teste.ocdt` } });
  return { id: u.id, name: u.name, email: u.email, role: u.role, jobTitle: u.jobTitle, mustChangePassword: false };
};
const stage = (ownerId: string, name: string) => db.pipelineStage.findFirstOrThrow({ where: { pipeline: { ownerId }, name, archivedAt: null } });
const newLead = (by: Actor, ownerId?: string) => createLead(db, by, { fullName: `Lead seg ${Date.now()}-${seq++}`, ownerId }, req);
const lastAudit = (where: object) => db.auditLog.findFirst({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });

beforeAll(async () => {
  [admin, ana] = await Promise.all([sessionUser("marcos"), sessionUser("ana")]);
  [juliana, bruno] = await Promise.all([sessionUser("juliana"), sessionUser("bruno")]);
  const passwordHash = await hashPassword("SenhaForte123");
  const g = await db.user.upsert({ where: { email: "gestor.t11@teste.ocdt" }, update: {}, create: { name: "Gestor Equipe T11", email: "gestor.t11@teste.ocdt", role: "GESTOR", passwordHash, isTestData: true } });
  const v = await db.user.upsert({ where: { email: "vend.t11@teste.ocdt" }, update: {}, create: { name: "Vendedor Equipe T11", email: "vend.t11@teste.ocdt", role: "VENDEDOR", managerId: g.id, passwordHash, isTestData: true } });
  await db.pipeline.upsert({ where: { ownerId: v.id }, update: {}, create: { ownerId: v.id, stages: { create: DEFAULT_STAGES.map((s, position) => ({ ...s, position })) } } });
  outroGestor = { id: g.id, role: "GESTOR" };
});
afterAll(async () => {
  await db.lead.updateMany({ where: { fullName: { startsWith: "Lead seg " } }, data: { isTestData: true } });
  await db.user.updateMany({ where: { email: { startsWith: "seg." } }, data: { isTestData: true } });
  await db.$disconnect();
});

const isDenied = (e: unknown) => e instanceof NotFoundError || e instanceof ForbiddenError;
async function expectDenied(p: Promise<unknown>) {
  const r = await p.then(() => "permitido", (e) => (isDenied(e) ? "negado" : `outro erro: ${String(e)}`));
  expect(r).toBe("negado");
}

describe("vendedor tentando mexer no lead de outro vendedor (IDOR)", () => {
  it("nenhuma operação passa e nada muda no banco", async () => {
    const lead = await newLead(bruno);
    const act = await createActivity(db, bruno, lead.id, { type: "LIGACAO", title: "Ligar", date: "2026-12-30" }, req);
    const snapshot = async () => ({
      lead: await db.lead.findUniqueOrThrow({ where: { id: lead.id } }),
      notes: await db.note.count({ where: { leadId: lead.id } }),
      acts: await db.activity.findMany({ where: { leadId: lead.id }, orderBy: { id: "asc" } }),
      transfers: await db.leadTransfer.count({ where: { leadId: lead.id } }),
    });
    const before = await snapshot();
    const anaStage = await stage(ana.id, "Proposta enviada");
    const brunoStage = await stage(bruno.id, "Proposta enviada");

    await expectDenied(getLead(db, ana, lead.id));
    await expectDenied(loadLeadDetail(db, ana, lead.id));
    await expectDenied(updateLead(db, ana, lead.id, { fullName: "Hackeado", value: "1" }, req));
    await expectDenied(addNote(db, ana, lead.id, "anotação indevida", req));
    await expectDenied(createActivity(db, ana, lead.id, { type: "TAREFA", title: "x", date: "2026-12-30" }, req));
    await expectDenied(setActivityDone(db, ana, act.id, true, req));
    await expectDenied(moveLead(db, ana, lead.id, brunoStage.id, {}, req));
    await expectDenied(moveLead(db, ana, lead.id, anaStage.id, {}, req));
    await expectDenied(transferLead(db, ana, lead.id, { toUserId: ana.id }, req));
    await expectDenied(deleteLead(db, ana, lead.id, req));
    await expectDenied(saveStages(db, ana, bruno.id, [{ name: "Etapa intrusa", color: "#3E8CD2" }], req));

    expect(await snapshot()).toEqual(before);
  });

  it("gestor de outra equipe também não alcança o lead", async () => {
    const lead = await newLead(ana);
    await expectDenied(getLead(db, outroGestor, lead.id));
    await expectDenied(updateLead(db, outroGestor, lead.id, { fullName: "Outra equipe" }, req));
    await expectDenied(transferLead(db, outroGestor, lead.id, { toUserId: bruno.id }, req));
    const d = await getDashboard(db, outroGestor, { period: "tudo" });
    expect(d.attention.some((a) => a.leadId === lead.id)).toBe(false);
  });

  it("leadExists só confirma IDs reais (para registrar a tentativa), sem expor dados", async () => {
    const lead = await newLead(bruno);
    expect(await leadExists(db, lead.id)).toBe(true);
    expect(await leadExists(db, "nao-existe")).toBe(false);
    expect(await leadExists(db, "x".repeat(200))).toBe(false);
  });
});

describe("funções administrativas recusadas para quem não é Admin", () => {
  it("vendedor e gestor não criam/alteram usuários, listas nem leem a auditoria", async () => {
    for (const who of [ana, { ...ana, ...(await sessionUser("juliana")) }]) {
      await expectDenied(createUser(db, who, { name: "Intruso Teste", email: `seg.intruso${seq++}@teste.ocdt`, role: "ADMIN", password: "SenhaForte123!" }, req));
      await expectDenied(updateUser(db, who, who.id, { name: who.name, email: who.email, role: "ADMIN" }, req));
      await expectDenied(setUserActive(db, who, admin.id, false, req));
      await expectDenied(resetUserPassword(db, who, admin.id, "SenhaForte123!", req));
      await expectDenied(addItem(db, who, "sources", "Origem intrusa", req));
      await expectDenied(searchAuditLogs(db, who, {}));
      await expectDenied(exportAuditLogs(db, who, {}));
      await expectDenied(listAuditActors(db, who));
      await expectDenied(resolveAuditNames(db, who, [admin.id]));
    }
    expect(await db.user.count({ where: { email: { startsWith: "seg.intruso" } } })).toBe(0);
  });

  it("matriz: auditoria, usuários, listas e exclusão de leads são exclusivos do Admin", () => {
    for (const p of ["audit.view", "audit.export", "user.manage", "settings.lists", "lead.delete"] as const) expect(PERMISSIONS[p]).toEqual(["ADMIN"]);
    expect(PERMISSIONS["lead.transfer"]).not.toContain("VENDEDOR");
  });
});

describe("trilha de auditoria: cada ação principal identifica o responsável", () => {
  it("criação, edição, mudança de etapa, transferência e exclusão de lead", async () => {
    const lead = await newLead(ana);
    expect(await lastAudit({ action: "lead.created", entityId: lead.id })).toMatchObject({ actorId: ana.id, ip: req.ip, userAgent: req.userAgent });

    await updateLead(db, ana, lead.id, { fullName: lead.fullName, company: "Empresa Auditada", value: "1.500" }, req);
    const upd = await lastAudit({ action: "lead.updated", entityId: lead.id });
    expect(upd?.actorId).toBe(ana.id);
    const rows = diffRows(upd?.diff);
    expect(rows).toContainEqual({ field: "Empresa", before: "(vazio)", after: "Empresa Auditada" });
    expect(rows.find((r) => r.field === "Valor")?.after).toMatch(/R\$\s1\.500/);

    await moveLead(db, ana, lead.id, (await stage(ana.id, "Reunião agendada")).id, {}, req);
    expect(await lastAudit({ action: "lead.stage_changed", entityId: lead.id })).toMatchObject({ actorId: ana.id });

    await transferLead(db, juliana, lead.id, { toUserId: bruno.id, reason: "teste de auditoria" }, req);
    expect(await lastAudit({ action: "lead.transferred", entityId: lead.id })).toMatchObject({ actorId: juliana.id });

    await deleteLead(db, admin, lead.id, req);
    expect(await lastAudit({ action: "lead.deleted", entityId: lead.id })).toMatchObject({ actorId: admin.id });
  });

  it("alteração de funil guarda as etapas antes e depois", async () => {
    const stages = await db.pipelineStage.findMany({ where: { pipeline: { ownerId: ana.id }, type: "OPEN", archivedAt: null }, orderBy: { position: "asc" } });
    const input = stages.map((s) => ({ id: s.id, name: s.name, color: s.color }));
    await saveStages(db, ana, ana.id, [...input, { name: `Pós-venda ${seq++}`, color: "#30B365" }], req);
    const log = await lastAudit({ action: "pipeline.updated", actorId: ana.id });
    const etapas = diffRows(log?.diff).find((r) => r.field === "Etapas do funil");
    expect(etapas?.after).toContain("Pós-venda");
    // desfaz (etapa vazia pode ser removida)
    await saveStages(db, ana, ana.id, input, req);
  });

  it("criação de usuário, mudança de perfil (permissão), desativação e senha", async () => {
    const u = await createUser(db, admin, { name: "Pessoa Auditada", email: `seg.auditada${Date.now()}@teste.ocdt`, role: "VENDEDOR", managerId: juliana.id, password: "SenhaForte123!" }, req);
    expect(await lastAudit({ action: "user.created", entityId: u.id })).toMatchObject({ actorId: admin.id });

    await updateUser(db, admin, u.id, { name: u.name, email: u.email, role: "GESTOR" }, req);
    const role = await lastAudit({ action: "user.role_changed", entityId: u.id });
    expect(role?.actorId).toBe(admin.id);
    const roleRow = diffRows(role?.diff).find((r) => r.field === "Perfil");
    expect(roleRow).toEqual({ field: "Perfil", before: "Vendedor", after: "Gestor" });
    expect(await db.pipeline.count({ where: { ownerId: u.id } })).toBe(0); // funil vazio removido ao virar gestor
    const names = await resolveAuditNames(db, admin, diffIds(role?.diff));
    expect(diffRows(role?.diff, names).find((r) => r.field === "Gestor")?.before).toBe("Juliana Prado");

    await resetUserPassword(db, admin, u.id, "OutraSenha123!", req);
    expect(await lastAudit({ action: "user.password_reset", entityId: u.id })).toMatchObject({ actorId: admin.id });
    await setUserActive(db, admin, u.id, false, req);
    expect(await lastAudit({ action: "user.deactivated", entityId: u.id })).toMatchObject({ actorId: admin.id });
  });
});

describe("registro de auditoria", () => {
  it("não pode ser alterado nem apagado (bloqueio no banco)", async () => {
    const log = await db.auditLog.findFirstOrThrow();
    await expect(db.auditLog.update({ where: { id: log.id }, data: { summary: "adulterado" } })).rejects.toThrow();
    await expect(db.auditLog.delete({ where: { id: log.id } })).rejects.toThrow();
    await expect(db.auditLog.deleteMany({})).rejects.toThrow();
    expect((await db.auditLog.findUniqueOrThrow({ where: { id: log.id } })).summary).toBe(log.summary);
  });

  it("tentativa negada é registrada, uma vez por minuto para o mesmo alvo", async () => {
    const before = await db.auditLog.count({ where: { action: "security.access_denied", actorId: ana.id } });
    const target = { area: "lead fora do seu alcance", entityType: "Lead", entityId: `alvo-${Date.now()}` };
    expect(await recordDenied(db, ana, target, req)).toBe(true);
    expect(await recordDenied(db, ana, target, req)).toBe(false); // repetição dentro de 1 minuto
    expect(await db.auditLog.count({ where: { action: "security.access_denied", actorId: ana.id } })).toBe(before + 1);
    const log = await lastAudit({ action: "security.access_denied", entityId: target.entityId });
    expect(log).toMatchObject({ actorId: ana.id, ip: req.ip, entityType: "Lead" });
  });

  it("limitador de repetição libera depois de 1 minuto", () => {
    const k = `k-${Date.now()}`;
    expect(shouldRecord(k, 1_000)).toBe(true);
    expect(shouldRecord(k, 30_000)).toBe(false);
    expect(shouldRecord(k, 61_001)).toBe(true);
  });

  it("filtros no servidor: categoria, pessoa, datas, busca e página", async () => {
    const all = await searchAuditLogs(db, admin, {});
    expect(all.rows.length).toBeLessThanOrEqual(all.pageSize);
    const leads = await searchAuditLogs(db, admin, { category: "lead" });
    expect(leads.rows.every((r) => r.action.startsWith("lead."))).toBe(true);
    const mine = await searchAuditLogs(db, admin, { actorId: ana.id });
    expect(mine.rows.every((r) => r.actorId === ana.id)).toBe(true);
    const future = await searchAuditLogs(db, admin, { from: "2999-01-01" });
    expect(future.total).toBe(0);
    if (all.total > all.pageSize) {
      const p2 = await searchAuditLogs(db, admin, {}, 2);
      expect(p2.rows[0].id).not.toBe(all.rows[0].id);
    }
    // valores inválidos são ignorados (não quebram e não viram SQL)
    expect(auditWhere({ category: "__proto__", from: "ontem", to: "2026-13-45'; DROP", q: "   " })).toEqual({});
    expect(auditWhere({ from: "2026-12-01" })).toEqual({ AND: [{ createdAt: { gte: new Date("2026-12-01T03:00:00.000Z") } }] });
    expect((await searchAuditLogs(db, admin, {}, -5)).page).toBe(1);
  });
});

describe("formatação segura", () => {
  it("valor em reais no formato brasileiro (ponto = milhar)", () => {
    expect(parseMoneyToCents("1.500")).toBe(150_000);
    expect(parseMoneyToCents("R$ 12.345.678")).toBe(1_234_567_800);
    expect(parseMoneyToCents("1.500,50")).toBe(150_050);
    expect(parseMoneyToCents("1500.5")).toBe(150_050);
    expect(parseMoneyToCents("2,5")).toBe(250);
    expect(() => parseMoneyToCents("abc")).toThrow();
  });

  it("CSV neutraliza fórmulas e escapa separadores", () => {
    expect(csvCell("=HYPERLINK(\"http://x\")")).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(csvCell("+5511")).toBe("'+5511");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell("a;b")).toBe('"a;b"');
    expect(csvCell(null)).toBe("");
  });

  it("antes/depois legível e navegador resumido", () => {
    expect(diffRows({ status: { de: "OPEN", para: "WON" } })).toEqual([{ field: "Situação", before: "Em andamento", after: "Venda concluída" }]);
    expect(diffRows({ sourceId: { de: null, para: "x1" } }, { x1: "Meta Ads" })).toEqual([{ field: "Origem", before: "(vazio)", after: "Meta Ads" }]);
    expect(diffRows({ managerId: { de: "sumiu", para: null } })[0].before).toBe("(registro removido)");
    expect(diffRows(null)).toEqual([]);
    expect(shortUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36")).toBe("Chrome · Windows");
  });
});
