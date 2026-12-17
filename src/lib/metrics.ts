/** Indicadores calculados sobre os dados do espaço de trabalho (já filtrados pelo escopo). */
import { dayDiff } from "./format";
import type { ActivityItem, LeadItem, StageItem } from "./types";

export function summarize(leads: LeadItem[]) {
  const open = leads.filter((l) => l.status === "OPEN");
  const won = leads.filter((l) => l.status === "WON");
  const lost = leads.filter((l) => l.status === "LOST");
  const closed = won.length + lost.length;
  return {
    total: leads.length,
    open: open.length,
    won: won.length,
    lost: lost.length,
    openValue: open.reduce((s, l) => s + l.valueCents, 0),
    wonValue: won.reduce((s, l) => s + l.valueCents, 0),
    totalValue: leads.reduce((s, l) => s + l.valueCents, 0),
    conversion: closed ? won.length / closed : 0,
  };
}

/**
 * Colunas do funil. Cada vendedor tem o próprio funil; na visão de vários vendedores,
 * as etapas de mesmo nome são agrupadas na mesma coluna (ordem pela posição).
 */
export function stageColumns(stages: StageItem[]) {
  const cols = new Map<string, { key: string; name: string; color: string; type: StageItem["type"]; order: number; stageIds: Set<string> }>();
  for (const s of stages) {
    const key = `${s.type}:${s.name.toLowerCase()}`;
    const c = cols.get(key);
    if (c) {
      c.stageIds.add(s.id);
      c.order = Math.min(c.order, s.order);
    } else cols.set(key, { key, name: s.name, color: s.color, type: s.type, order: s.order, stageIds: new Set([s.id]) });
  }
  const rank = { OPEN: 0, WON: 1, LOST: 2 } as const;
  return [...cols.values()].sort((a, b) => rank[a.type] - rank[b.type] || a.order - b.order);
}

export function byStage(leads: LeadItem[], stages: StageItem[]) {
  return stageColumns(stages).map((c) => {
    const items = leads.filter((l) => c.stageIds.has(l.stageId));
    return { id: c.key, name: c.name, color: c.color, count: items.length, value: items.reduce((a, l) => a + l.valueCents, 0) };
  });
}

export function activitiesOf(leads: LeadItem[], activities: ActivityItem[]) {
  const ids = new Set(leads.map((l) => l.id));
  return activities.filter((a) => ids.has(a.leadId));
}

export function openActivities(leads: LeadItem[], activities: ActivityItem[]) {
  return activitiesOf(leads, activities)
    .filter((a) => !a.doneAt)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

const lastTouch = (l: LeadItem) => l.lastInteractionAt ?? l.createdAt;

/** Oportunidades abertas que precisam de atenção: atividade atrasada, sem próxima atividade ou parada há 5+ dias. */
export function needsAttention(leads: LeadItem[], activities: ActivityItem[], now: string) {
  const acts = openActivities(leads, activities);
  return leads
    .filter((l) => l.status === "OPEN")
    .map((l) => {
      const mine = acts.filter((a) => a.leadId === l.id);
      const overdue = mine.find((a) => dayDiff(a.dueAt, now) < 0);
      const idle = -dayDiff(lastTouch(l), now);
      const reason = overdue
        ? `Atividade atrasada: ${overdue.title}`
        : mine.length === 0
          ? "Sem próxima atividade agendada"
          : idle >= 5
            ? `Sem interação há ${idle} dias`
            : null;
      return reason ? { lead: l, reason, severity: overdue ? 2 : 1 } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => b.severity - a.severity);
}

/** Leads abertos ainda na primeira etapa do funil do dono (nunca contatados). */
export function withoutContact(leads: LeadItem[], stages: StageItem[]) {
  const first = new Map<string, string>();
  for (const s of [...stages].filter((s) => s.type === "OPEN").sort((a, b) => a.order - b.order)) if (!first.has(s.ownerId)) first.set(s.ownerId, s.id);
  return leads.filter((l) => l.status === "OPEN" && first.get(l.ownerId) === l.stageId);
}

export { lastTouch };
