/*
 * Indicadores do dashboard (Etapa 10). Funções puras: recebem os dados JÁ FILTRADOS pelo escopo
 * do perfil (o servidor monta o espaço de trabalho com leadScope/activityScope) e devolvem só números.
 *
 * Definições (também em docs/ETAPA-10-DASHBOARD.md):
 * - Retrato atual (não depende do período): carteira, negociações em andamento, leads por etapa,
 *   leads sem contato, precisam de atenção, próximas atividades.
 * - Do período: novas oportunidades (criadas), vendas concluídas e perdidas (pela data de fechamento),
 *   valor vendido, conversão = ganhas ÷ (ganhas + perdidas), ticket médio, ciclo médio de venda.
 * - Comparação: mesmo número de dias imediatamente antes do período.
 */
import { lastTouch, needsAttention, openActivities, stageColumns, withoutContact } from "./metrics";
import { leadTitle, type ActivityItem, type LeadItem, type StageItem, type UserItem } from "./types";

export const PERIODS = {
  mes: "Este mês",
  "30d": "Últimos 30 dias",
  "90d": "Últimos 90 dias",
  ano: "Este ano",
  tudo: "Todo o período",
} as const;
export type PeriodKey = keyof typeof PERIODS;
export const isPeriod = (v: unknown): v is PeriodKey => typeof v === "string" && Object.hasOwn(PERIODS, v);

const OFFSET = "-03:00"; // horário de Brasília (sem horário de verão desde 2019)
const DAY = 86_400_000;

/** Partes da data no fuso de Brasília. */
function spParts(d: Date) {
  const [y, m, day] = d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).split("-").map(Number);
  return { y, m, day };
}
const spDate = (y: number, m: number, d = 1) => new Date(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}T00:00:00${OFFSET}`);

export type Period = { key: PeriodKey; label: string; from: Date | null; to: Date; prevFrom: Date | null; prevTo: Date | null };

export function resolvePeriod(key: PeriodKey, nowIso: string): Period {
  const now = new Date(nowIso);
  const { y, m, day } = spParts(now);
  const today = spDate(y, m, day);
  const from =
    key === "mes" ? spDate(y, m)
    : key === "30d" ? new Date(today.getTime() - 29 * DAY)
    : key === "90d" ? new Date(today.getTime() - 89 * DAY)
    : key === "ano" ? spDate(y, 1)
    : null;
  const len = from ? now.getTime() - from.getTime() : 0;
  return { key, label: PERIODS[key], from, to: now, prevFrom: from ? new Date(from.getTime() - len) : null, prevTo: from ? new Date(from.getTime() - 1) : null };
}

const inRange = (iso: string | null, from: Date | null, to: Date | null) => {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return (!from || t >= from.getTime()) && (!to || t < to.getTime() + 1);
};

function periodStats(leads: LeadItem[], from: Date | null, to: Date | null) {
  const created = leads.filter((l) => inRange(l.createdAt, from, to));
  const closed = leads.filter((l) => l.status !== "OPEN" && inRange(l.closedAt, from, to));
  const won = closed.filter((l) => l.status === "WON");
  const lost = closed.filter((l) => l.status === "LOST");
  const wonValue = won.reduce((a, l) => a + l.valueCents, 0);
  const cycle = won.map((l) => (new Date(l.closedAt!).getTime() - new Date(l.createdAt).getTime()) / DAY);
  return {
    newLeads: created.length,
    won: won.length,
    lost: lost.length,
    wonValue,
    conversion: won.length + lost.length ? won.length / (won.length + lost.length) : null,
    avgTicket: won.length ? Math.round(wonValue / won.length) : null,
    avgCycleDays: cycle.length ? Math.round(cycle.reduce((a, b) => a + b, 0) / cycle.length) : null,
    wonLeads: won,
    lostLeads: lost,
    createdLeads: created,
  };
}

/** Variação percentual (arredondada); null quando não há base de comparação. */
export function delta(cur: number | null, prev: number | null): number | null {
  if (cur === null || prev === null || prev === 0) return null;
  return Math.round(((cur - prev) / prev) * 100);
}

export type DashboardInput = { now: string; leads: LeadItem[]; activities: ActivityItem[]; stages: StageItem[]; users: UserItem[] };

export function computeDashboard(input: DashboardInput, periodKey: PeriodKey) {
  const { leads, activities, stages, users, now } = input;
  const period = resolvePeriod(periodKey, now);
  const cur = periodStats(leads, period.from, period.to);
  const prev = period.prevFrom ? periodStats(leads, period.prevFrom, period.prevTo) : null;
  const open = leads.filter((l) => l.status === "OPEN");
  const name = (id: string) => users.find((u) => u.id === id)?.name ?? "—";
  const attention = needsAttention(leads, activities, now);
  const sellers = users.filter((u) => u.role === "VENDEDOR" && (leads.some((l) => l.ownerId === u.id) || u.active));

  const byStage = stageColumns(stages)
    .filter((c) => c.type === "OPEN")
    .map((c) => {
      const items = open.filter((l) => c.stageIds.has(l.stageId));
      return { name: c.name, color: c.color, count: items.length, value: items.reduce((a, l) => a + l.valueCents, 0) };
    });

  const team = sellers.map((u) => {
    const mine = leads.filter((l) => l.ownerId === u.id);
    const s = periodStats(mine, period.from, period.to);
    const mineOpen = mine.filter((l) => l.status === "OPEN");
    const late = openActivities(mine, activities).filter((a) => new Date(a.dueAt).getTime() < new Date(now).getTime()).length;
    return {
      id: u.id, name: u.name, active: u.active,
      total: mine.length, open: mineOpen.length, openValue: mineOpen.reduce((a, l) => a + l.valueCents, 0),
      newLeads: s.newLeads, won: s.won, lost: s.lost, wonValue: s.wonValue, conversion: s.conversion, avgTicket: s.avgTicket,
      lateTasks: late, attention: attention.filter((x) => x.lead.ownerId === u.id).length,
    };
  }).sort((a, b) => b.wonValue - a.wonValue || b.openValue - a.openValue);

  // Origem: o que entrou no período e o que fechou no período, por canal.
  const sourceNames = [...new Set(leads.map((l) => l.source ?? "Sem origem"))];
  const bySource = sourceNames.map((s) => {
    const of = (l: LeadItem) => (l.source ?? "Sem origem") === s;
    const won = cur.wonLeads.filter(of);
    const lost = cur.lostLeads.filter(of);
    return {
      name: s,
      newLeads: cur.createdLeads.filter(of).length,
      won: won.length,
      lost: lost.length,
      wonValue: won.reduce((a, l) => a + l.valueCents, 0),
      conversion: won.length + lost.length ? won.length / (won.length + lost.length) : null,
      openValue: open.filter(of).reduce((a, l) => a + l.valueCents, 0),
    };
  }).filter((r) => r.newLeads || r.won || r.lost || r.openValue).sort((a, b) => b.wonValue - a.wonValue || b.newLeads - a.newLeads);

  const reasons = new Map<string, number>();
  for (const l of cur.lostLeads) reasons.set(l.lossReason ?? "Sem motivo", (reasons.get(l.lossReason ?? "Sem motivo") ?? 0) + 1);
  const lossReasons = [...reasons.entries()].map(([n, count]) => ({ name: n, count })).sort((a, b) => b.count - a.count);

  // Tendência: últimos 6 meses (vendas por mês de fechamento).
  const { y, m } = spParts(new Date(now));
  const trend = Array.from({ length: 6 }, (_, i) => {
    const idx = y * 12 + (m - 1) - 5 + i; // índice absoluto do mês
    const start = spDate(Math.floor(idx / 12), (idx % 12) + 1);
    const end = spDate(Math.floor((idx + 1) / 12), ((idx + 1) % 12) + 1);
    const s = periodStats(leads, start, new Date(end.getTime() - 1));
    const label = start.toLocaleDateString("pt-BR", { month: "short", year: "2-digit", timeZone: "America/Sao_Paulo" }).replace(".", "").replace(" de ", "/");
    return { month: label, wonValue: s.wonValue, won: s.won, lost: s.lost };
  });

  const nextActivities = openActivities(leads, activities).slice(0, 6).map((a) => {
    const lead = leads.find((l) => l.id === a.leadId)!;
    return { id: a.id, type: a.type, title: a.title, dueAt: a.dueAt, leadId: a.leadId, leadTitle: leadTitle(lead), contact: lead.company ? lead.fullName : null, assigneeName: name(a.assigneeId) };
  });

  return {
    now,
    period: { key: period.key, label: period.label, from: period.from?.toISOString() ?? null, to: period.to.toISOString(), compared: !!prev },
    kpis: {
      totalLeads: leads.length,
      totalValue: leads.reduce((a, l) => a + l.valueCents, 0),
      open: open.length,
      openValue: open.reduce((a, l) => a + l.valueCents, 0),
      newLeads: cur.newLeads,
      won: cur.won,
      lost: cur.lost,
      wonValue: cur.wonValue,
      conversion: cur.conversion,
      avgTicket: cur.avgTicket,
      avgCycleDays: cur.avgCycleDays,
      withoutContact: withoutContact(leads, stages).length,
      attention: attention.length,
      lateTasks: openActivities(leads, activities).filter((a) => new Date(a.dueAt).getTime() < new Date(now).getTime()).length,
    },
    deltas: {
      newLeads: prev ? delta(cur.newLeads, prev.newLeads) : null,
      won: prev ? delta(cur.won, prev.won) : null,
      lost: prev ? delta(cur.lost, prev.lost) : null,
      wonValue: prev ? delta(cur.wonValue, prev.wonValue) : null,
      conversion: prev && cur.conversion !== null && prev.conversion !== null ? Math.round((cur.conversion - prev.conversion) * 100) : null,
    },
    byStage,
    team,
    bySource,
    lossReasons,
    trend,
    attention: attention.slice(0, 8).map((x) => ({ leadId: x.lead.id, title: leadTitle(x.lead), reason: x.reason, severity: x.severity, ownerName: name(x.lead.ownerId), lastTouch: lastTouch(x.lead) })),
    nextActivities,
  };
}
export type DashboardData = ReturnType<typeof computeDashboard>;
