"use client";

import Link from "next/link";
import { CalendarCheck2, CalendarPlus } from "lucide-react";
import { useState } from "react";
import { ActivityIcon, ACTIVITY_META } from "@/components/activities/activity-icon";
import { useDemoSession } from "@/components/app/role-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { useComingSoon } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { DEMO_TODAY, leadById, userById, visibleLeads, type ActivityType, type DemoActivity } from "@/lib/demo/data";
import { activitiesFor } from "@/lib/demo/metrics";
import { dayDiff, formatDateTime, formatDue } from "@/lib/format";

type Group = "atrasadas" | "hoje" | "proximas" | "concluidas";

function groupOf(a: DemoActivity): Group {
  if (a.doneAt) return "concluidas";
  const d = dayDiff(a.dueAt, DEMO_TODAY);
  return d < 0 ? "atrasadas" : d === 0 ? "hoje" : "proximas";
}

export function ActivitiesView() {
  const { role, user } = useDemoSession();
  const soon = useComingSoon();
  const [tab, setTab] = useState<Group>("hoje");
  const [type, setType] = useState<"" | ActivityType>("");
  const all = activitiesFor(visibleLeads(role, user.id)).filter((a) => !type || a.type === type);
  const count = (g: Group) => all.filter((a) => groupOf(a) === g).length;
  const items = all.filter((a) => groupOf(a) === tab).sort((a, b) => a.dueAt.localeCompare(b.dueAt));

  return (
    <>
      <PageHeader
        title="Atividades"
        description={role === "VENDEDOR" ? "Suas ligações, mensagens, reuniões e tarefas." : "Atividades dos leads que você acompanha."}
        actions={<Button onClick={() => soon("Etapa 7", "O agendamento de atividades")}><CalendarPlus /> Nova atividade</Button>}
      />
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3 pr-4">
          <Tabs
            className="flex-1 px-3"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "atrasadas", label: "Atrasadas", count: count("atrasadas") },
              { id: "hoje", label: "Hoje", count: count("hoje") },
              { id: "proximas", label: "Próximas", count: count("proximas") },
              { id: "concluidas", label: "Concluídas", count: count("concluidas") },
            ]}
          />
          <Select value={type} onChange={(e) => setType(e.target.value as ActivityType)} className="mb-2 h-9 w-40" aria-label="Tipo">
            <option value="">Todos os tipos</option>
            {(Object.keys(ACTIVITY_META) as ActivityType[]).map((t) => <option key={t} value={t}>{ACTIVITY_META[t].label}</option>)}
          </Select>
        </div>
        {items.length === 0 ? (
          <EmptyState icon={CalendarCheck2} title="Nada por aqui" description="Nenhuma atividade nesta lista." />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((a) => {
              const lead = leadById(a.leadId)!;
              const due = formatDue(a.dueAt, DEMO_TODAY);
              return (
                <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <input
                    type="checkbox"
                    defaultChecked={!!a.doneAt}
                    onChange={() => soon("Etapa 7", "Concluir atividades")}
                    aria-label={`Concluir: ${a.title}`}
                    className="size-4 accent-[var(--success)]"
                  />
                  <ActivityIcon type={a.type} />
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-sm font-semibold", a.doneAt && "text-muted line-through")}>{a.title}</p>
                    <Link href={`/leads/${lead.id}`} className="truncate text-xs text-muted hover:text-brand-text hover:underline">
                      {lead.company} · {lead.fullName}
                    </Link>
                  </div>
                  {role !== "VENDEDOR" && <Avatar name={userById(a.assigneeId)!.name} size={24} />}
                  <span className={cn("w-36 text-right text-xs font-semibold", a.doneAt ? "text-success" : due.late ? "text-danger" : "text-muted")}>
                    {a.doneAt ? `Concluída ${formatDateTime(a.doneAt)}` : due.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
