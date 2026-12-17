"use client";

import Link from "next/link";
import { CalendarCheck2, CalendarPlus } from "lucide-react";
import { useState } from "react";
import { ActivityIcon, ACTIVITY_META } from "@/components/activities/activity-icon";
import { useApp } from "@/components/app/role-context";
import { ActivityCheck, ActivityForm } from "@/components/leads/lead-detail";
import { Modal } from "@/components/ui/modal";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { activitiesOf } from "@/lib/metrics";
import { leadTitle, type ActivityItem, type ActivityType } from "@/lib/types";
import { dayDiff, formatDateTime, formatDue } from "@/lib/format";

type Group = "atrasadas" | "hoje" | "proximas" | "concluidas";

function groupOf(a: ActivityItem, now: string): Group {
  if (a.doneAt) return "concluidas";
  const d = dayDiff(a.dueAt, now);
  return d < 0 ? "atrasadas" : d === 0 ? "hoje" : "proximas";
}

export function ActivitiesView() {
  const { role, ws, leadById, userName } = useApp();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<Group>("hoje");
  const [type, setType] = useState<"" | ActivityType>("");
  const all = activitiesOf(ws.leads, ws.activities).filter((a) => !type || a.type === type);
  const openLeads = ws.leads
    .filter((l) => l.status === "OPEN")
    .map((l) => ({ id: l.id, label: leadTitle(l) }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  const count = (g: Group) => all.filter((a) => groupOf(a, ws.now) === g).length;
  const items = all.filter((a) => groupOf(a, ws.now) === tab).sort((a, b) => a.dueAt.localeCompare(b.dueAt));

  return (
    <>
      <PageHeader
        title="Atividades"
        description={role === "VENDEDOR" ? "Suas ligações, mensagens, reuniões e tarefas." : "Atividades dos leads que você acompanha."}
        actions={<Button onClick={() => setCreating(true)} disabled={!openLeads.length}><CalendarPlus /> Nova atividade</Button>}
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
              const lead = leadById(a.leadId);
              if (!lead) return null;
              const due = formatDue(a.dueAt, ws.now);
              return (
                <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <ActivityCheck id={a.id} done={!!a.doneAt} title={a.title} />
                  <ActivityIcon type={a.type} />
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-sm font-semibold", a.doneAt && "text-muted line-through")}>{a.title}</p>
                    <Link href={`/leads/${lead.id}`} className="truncate text-xs text-muted hover:text-brand-text hover:underline">
                      {leadTitle(lead)}{lead.company ? ` · ${lead.fullName}` : ""}
                    </Link>
                  </div>
                  {role !== "VENDEDOR" && <Avatar name={userName(a.assigneeId)} size={24} />}
                  <span className={cn("w-36 text-right text-xs font-semibold", a.doneAt ? "text-success" : due.late ? "text-danger" : "text-muted")}>
                    {a.doneAt ? `Concluída ${formatDateTime(a.doneAt)}` : due.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Modal open={creating} onClose={() => setCreating(false)} title="Agendar atividade" description="A atividade fica com o vendedor responsável pelo lead." size="sm">
        {creating && (
          <ActivityForm
            leads={openLeads}
            now={ws.now}
            onCancel={() => setCreating(false)}
            onDone={(m) => {
              setCreating(false);
              if (m) toast({ tone: "success", title: m });
            }}
          />
        )}
      </Modal>
    </>
  );
}
