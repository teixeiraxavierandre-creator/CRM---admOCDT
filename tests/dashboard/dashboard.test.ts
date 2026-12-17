import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { computeDashboard, isPeriod, resolvePeriod } from "@/lib/dashboard";
import type { LeadItem, StageItem, UserItem } from "@/lib/types";
import { createPrismaClient } from "@/server/db/create-client";
import { hashPassword } from "@/server/auth/password";
import { getDashboard } from "@/server/dashboard/service";
import { DEFAULT_STAGES } from "@/server/defaults";
import { ForbiddenError } from "@/server/errors";
import type { Actor } from "@/server/permissions/policy";

/* ----------------------------- funções puras ----------------------------- */

const NOW = "2026-12-17T15:00:00.000Z"; // 12h em Brasília

describe("períodos (fuso de Brasília)", () => {
  it("'Este mês' começa à 0h do dia 1 em Brasília (03:00 UTC)", () => {
    const p = resolvePeriod("mes", NOW);
    expect(p.from!.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(p.to.toISOString()).toBe(NOW);
    // Período anterior com a mesma duração, terminando antes do início do atual.
    expect(p.prevTo!.getTime()).toBe(p.from!.getTime() - 1);
    expect(p.from!.getTime() - p.prevFrom!.getTime()).toBe(p.to.getTime() - p.from!.getTime());
  });

  it("às 23h do dia 31 em Brasília (02h UTC do dia seguinte) ainda é o mês corrente", () => {
    const p = resolvePeriod("mes", "2027-01-01T02:00:00.000Z");
    expect(p.from!.toISOString()).toBe("2026-12-01T03:00:00.000Z");
  });

  it("30/90 dias incluem hoje; 'ano' começa em 1º/jan; 'tudo' não tem início nem comparação", () => {
    expect(resolvePeriod("30d", NOW).from!.toISOString()).toBe("2026-11-18T03:00:00.000Z");
    expect(resolvePeriod("90d", NOW).from!.toISOString()).toBe("2026-09-19T03:00:00.000Z");
    expect(resolvePeriod("ano", NOW).from!.toISOString()).toBe("2026-01-01T03:00:00.000Z");
    const all = resolvePeriod("tudo", NOW);
    expect(all.from).toBeNull();
    expect(all.prevFrom).toBeNull();
  });

  it("valores desconhecidos de período são rejeitados", () => {
    expect(isPeriod("mes")).toBe(true);
    expect(isPeriod("semana")).toBe(false);
    expect(isPeriod("__proto__")).toBe(false);
    expect(isPeriod(undefined)).toBe(false);
  });
});

describe("cálculo dos indicadores", () => {
  const stages: StageItem[] = [
    { id: "s1", name: "Novo lead", color: "#000", type: "OPEN", order: 0, ownerId: "u1" },
    { id: "s2", name: "Proposta", color: "#000", type: "OPEN", order: 1, ownerId: "u1" },
    { id: "sw", name: "Venda concluída", color: "#000", type: "WON", order: 2, ownerId: "u1" },
    { id: "sl", name: "Perdido", color: "#000", type: "LOST", order: 3, ownerId: "u1" },
  ];
  const users: UserItem[] = [
    { id: "u1", name: "Vendedor Um", email: "u1@x", role: "VENDEDOR", jobTitle: null, managerId: null, active: true, lastLoginAt: null },
  ];
  let n = 0;
  const lead = (p: Partial<LeadItem>): LeadItem => ({
    id: `l${n++}`, fullName: `Lead ${n}`, company: null, phone: null, whatsapp: null, email: null, segment: null, city: null, state: null,
    sourceId: null, source: "Google Ads", serviceId: null, service: null, valueCents: 100_000, ownerId: "u1", stageId: "s1", status: "OPEN",
    lossReason: null, lossNote: null, notes: null, isTestData: true, createdAt: "2026-12-05T12:00:00.000Z", lastInteractionAt: "2026-12-16T12:00:00.000Z", closedAt: null,
    ...p,
  });
  const leads = [
    lead({ stageId: "s1" }),
    lead({ stageId: "s2", valueCents: 500_000, source: "Instagram" }),
    // Ganhas no mês: 2 (10 e 20 dias de ciclo)
    lead({ stageId: "sw", status: "WON", valueCents: 300_000, createdAt: "2026-12-01T12:00:00.000Z", closedAt: "2026-12-11T12:00:00.000Z" }),
    lead({ stageId: "sw", status: "WON", valueCents: 100_000, createdAt: "2026-11-20T12:00:00.000Z", closedAt: "2026-12-10T12:00:00.000Z" }),
    // Perdida no mês
    lead({ stageId: "sl", status: "LOST", lossReason: "Preço", createdAt: "2026-11-01T12:00:00.000Z", closedAt: "2026-12-02T12:00:00.000Z" }),
    // Ganha no mês anterior (comparação)
    lead({ stageId: "sw", status: "WON", valueCents: 200_000, createdAt: "2026-10-01T12:00:00.000Z", closedAt: "2026-11-25T12:00:00.000Z" }),
  ];
  const d = computeDashboard({ now: NOW, leads, activities: [], stages, users }, "mes");

  it("retrato atual e números do período", () => {
    expect(d.kpis.totalLeads).toBe(6);
    expect(d.kpis.open).toBe(2);
    expect(d.kpis.openValue).toBe(600_000);
    expect(d.kpis.totalValue).toBe(1_300_000);
    expect(d.kpis.newLeads).toBe(3); // criados em dezembro
    expect(d.kpis.won).toBe(2);
    expect(d.kpis.lost).toBe(1);
    expect(d.kpis.wonValue).toBe(400_000);
    expect(d.kpis.conversion).toBeCloseTo(2 / 3);
    expect(d.kpis.avgTicket).toBe(200_000);
    expect(d.kpis.avgCycleDays).toBe(15);
    expect(d.kpis.withoutContact).toBe(1); // aberto na 1ª etapa
  });

  it("comparação com o período anterior equivalente", () => {
    expect(d.period.compared).toBe(true);
    expect(d.deltas.won).toBe(100); // 2 vs 1
    expect(d.deltas.wonValue).toBe(100); // 4.000 vs 2.000
    expect(d.deltas.conversion).toBe(-33); // 66,7% vs 100% → -33 p.p.
  });

  it("etapas, origens, motivos de perda, equipe e tendência", () => {
    expect(d.byStage.map((s) => [s.name, s.count])).toEqual([["Novo lead", 1], ["Proposta", 1]]);
    const google = d.bySource.find((s) => s.name === "Google Ads")!;
    expect(google).toMatchObject({ won: 2, lost: 1, wonValue: 400_000 });
    expect(d.lossReasons).toEqual([{ name: "Preço", count: 1 }]);
    expect(d.team).toHaveLength(1);
    expect(d.team[0]).toMatchObject({ total: 6, won: 2, lost: 1, open: 2 });
    expect(d.trend).toHaveLength(6);
    expect(d.trend.at(-1)).toMatchObject({ won: 2, wonValue: 400_000 });
    expect(d.trend.at(-2)).toMatchObject({ won: 1, wonValue: 200_000 });
  });

  it("sem dados, nada quebra e as taxas ficam vazias (não zero)", () => {
    const e = computeDashboard({ now: NOW, leads: [], activities: [], stages, users }, "mes");
    expect(e.kpis.conversion).toBeNull();
    expect(e.kpis.avgTicket).toBeNull();
    expect(e.deltas.won).toBeNull();
  });
});

/* --------------------------- escopo no servidor --------------------------- */

const db = createPrismaClient();
let admin: Actor, juliana: Actor, ana: Actor, bruno: Actor, outroGestor: Actor, outroVendedor: Actor;

const actor = async (n: string): Promise<Actor> => {
  const u = await db.user.findUniqueOrThrow({ where: { email: `${n}@teste.ocdt` } });
  return { id: u.id, role: u.role };
};

beforeAll(async () => {
  [admin, juliana, ana, bruno] = await Promise.all(["marcos", "juliana", "ana", "bruno"].map(actor));
  const passwordHash = await hashPassword("SenhaForte123");
  const g = await db.user.upsert({ where: { email: "gestor.t10@teste.ocdt" }, update: {}, create: { name: "Gestor Equipe T10", email: "gestor.t10@teste.ocdt", role: "GESTOR", passwordHash, isTestData: true } });
  const v = await db.user.upsert({ where: { email: "vend.t10@teste.ocdt" }, update: {}, create: { name: "Vendedor Equipe T10", email: "vend.t10@teste.ocdt", role: "VENDEDOR", managerId: g.id, passwordHash, isTestData: true } });
  await db.pipeline.upsert({ where: { ownerId: v.id }, update: {}, create: { ownerId: v.id, stages: { create: DEFAULT_STAGES.map((s, position) => ({ ...s, position })) } } });
  outroGestor = { id: g.id, role: "GESTOR" };
  outroVendedor = { id: v.id, role: "VENDEDOR" };
});
afterAll(async () => {
  await db.$disconnect();
});

const countLeads = (where: object = {}) => db.lead.count({ where: { deletedAt: null, ...where } });

describe("dashboard respeita as permissões", () => {
  it("admin vê o total da empresa (todos os leads não excluídos)", async () => {
    const d = await getDashboard(db, admin, { period: "tudo" });
    expect(d.kpis.totalLeads).toBe(await countLeads());
    expect(d.kpis.won).toBe(await countLeads({ status: "WON" }));
  });

  it("vendedor vê só os próprios números, sem lista de vendedores nem comparativo", async () => {
    const d = await getDashboard(db, ana, { period: "tudo" });
    expect(d.kpis.totalLeads).toBe(await countLeads({ ownerId: ana.id }));
    expect(d.kpis.won).toBe(await countLeads({ ownerId: ana.id, status: "WON" }));
    expect(d.sellers).toEqual([]);
    expect(d.team.map((t) => t.id)).toEqual([ana.id]);
    expect(d.attention.every((a) => a.ownerName === "Ana Souza" || a.ownerName.startsWith("Ana"))).toBe(true);
  });

  it("vendedor não usa o filtro de vendedor para ver outro (?vendedor= é ignorado)", async () => {
    const d = await getDashboard(db, ana, { period: "tudo", sellerId: bruno.id });
    expect(d.sellerId).toBeNull();
    expect(d.kpis.totalLeads).toBe(await countLeads({ ownerId: ana.id }));
  });

  it("gestor vê a equipe e pode filtrar um vendedor dela", async () => {
    const team = await db.user.findMany({ where: { managerId: juliana.id }, select: { id: true } });
    const d = await getDashboard(db, juliana, { period: "tudo" });
    expect(d.kpis.totalLeads).toBe(await countLeads({ ownerId: { in: team.map((t) => t.id) } }));
    const f = await getDashboard(db, juliana, { period: "tudo", sellerId: bruno.id });
    expect(f.sellerId).toBe(bruno.id);
    expect(f.kpis.totalLeads).toBe(await countLeads({ ownerId: bruno.id }));
  });

  it("gestor de outra equipe não vê nada da equipe da Juliana, nem pelo filtro", async () => {
    const d = await getDashboard(db, outroGestor, { period: "tudo", sellerId: ana.id });
    expect(d.sellerId).toBeNull(); // fora do escopo: filtro ignorado
    expect(d.kpis.totalLeads).toBe(await countLeads({ ownerId: outroVendedor.id }));
    expect(d.sellers.map((s) => s.id)).not.toContain(ana.id);
    expect(d.team.map((t) => t.id)).not.toContain(ana.id);
  });

  it("período inválido volta para 'Este mês'; IDs inexistentes não quebram", async () => {
    const d = await getDashboard(db, admin, { period: "<script>", sellerId: "nao-existe" });
    expect(d.period.key).toBe("mes");
    expect(d.sellerId).toBeNull();
  });

  it("perfil sem permissão de ver leads é barrado", async () => {
    await expect(getDashboard(db, { id: "x", role: "NENHUM" as never })).rejects.toBeInstanceOf(ForbiddenError);
  });
});
