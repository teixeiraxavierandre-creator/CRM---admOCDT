import { ACTIVITIES, DEMO_TODAY, STAGES, type DemoActivity, type DemoLead } from "./data";
import { dayDiff } from "@/lib/format";

export function summarize(leads: DemoLead[]) {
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

export function byStage(leads: DemoLead[]) {
  return STAGES.map((s) => {
    const items = leads.filter((l) => l.stageId === s.id);
    return { id: s.id, name: s.name, color: s.color, count: items.length, value: items.reduce((a, l) => a + l.valueCents, 0) };
  });
}

export function activitiesFor(leads: DemoLead[]): DemoActivity[] {
  const ids = new Set(leads.map((l) => l.id));
  return ACTIVITIES.filter((a) => ids.has(a.leadId));
}

export function openActivities(leads: DemoLead[]) {
  return activitiesFor(leads)
    .filter((a) => !a.doneAt)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

/** Oportunidades abertas que precisam de atenção: atividade atrasada, sem próxima atividade ou parada há 5+ dias. */
export function needsAttention(leads: DemoLead[]) {
  const acts = openActivities(leads);
  return leads
    .filter((l) => l.status === "OPEN")
    .map((l) => {
      const mine = acts.filter((a) => a.leadId === l.id);
      const overdue = mine.find((a) => dayDiff(a.dueAt, DEMO_TODAY) < 0);
      const idle = -dayDiff(l.lastInteractionAt, DEMO_TODAY);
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

/** Leads ainda na primeira etapa (nunca contatados). */
export function withoutContact(leads: DemoLead[]) {
  return leads.filter((l) => l.stageId === "s1");
}
