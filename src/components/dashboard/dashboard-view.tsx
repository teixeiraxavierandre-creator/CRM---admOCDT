"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CircleDollarSign,
  Handshake,
  PhoneOff,
  Target,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import { useDemoSession } from "@/components/app/role-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { ActivityIcon } from "@/components/activities/activity-icon";
import { DEMO_TODAY, leadById, sellersVisibleTo, userById, visibleLeads } from "@/lib/demo/data";
import { byStage, needsAttention, openActivities, summarize, withoutContact } from "@/lib/demo/metrics";
import { formatBRL, formatDue, formatPercent } from "@/lib/format";
import { cn } from "@/lib/cn";
import { StageChart, TeamChart } from "./charts";

export function DashboardView() {
  const { role, user } = useDemoSession();
  const leads = visibleLeads(role, user.id);
  const s = summarize(leads);
  const stages = byStage(leads);
  const attention = needsAttention(leads);
  const nextActs = openActivities(leads).slice(0, 6);
  const sellers = sellersVisibleTo(role, user.id);
  const team = sellers.map((u) => {
    const mine = leads.filter((l) => l.ownerId === u.id);
    const m = summarize(mine);
    return { user: u, ...m };
  });

  const title = role === "ADMIN" ? "Visão geral da empresa" : role === "GESTOR" ? "Desempenho da equipe" : `Olá, ${user.name.split(" ")[0]}`;
  const subtitle =
    role === "ADMIN"
      ? "Todos os funis, vendedores e negociações."
      : role === "GESTOR"
        ? `${sellers.length} vendedores sob sua gestão.`
        : "Seu funil, suas metas e o que precisa da sua atenção hoje.";

  return (
    <>
      <PageHeader title={title} description={subtitle} actions={<Badge tone="outline">Período: dezembro/2026 (teste)</Badge>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {role === "GESTOR" ? (
          <>
            <KpiCard icon={Users} label="Leads da equipe" value={String(s.total)} hint={`${s.open} em andamento`} />
            <KpiCard icon={Trophy} label="Vendas concluídas" value={String(s.won)} hint={formatBRL(s.wonValue)} />
            <KpiCard icon={PhoneOff} label="Leads sem contato" value={String(withoutContact(leads).length)} hint="ainda em “Novo lead”" />
            <KpiCard icon={AlertTriangle} label="Precisam de acompanhamento" value={String(attention.length)} hint="oportunidades" />
          </>
        ) : (
          <>
            <KpiCard icon={Users} label={role === "ADMIN" ? "Total de leads" : "Meus leads"} value={String(s.total)} hint={`${s.open} em andamento`} />
            <KpiCard icon={Handshake} label="Em negociação (valor)" value={formatBRL(s.openValue)} hint={`${s.open} oportunidades abertas`} />
            <KpiCard icon={CircleDollarSign} label="Valor vendido" value={formatBRL(s.wonValue)} hint={`${s.won} vendas concluídas`} />
            <KpiCard icon={Target} label="Taxa de conversão" value={formatPercent(s.conversion)} hint="ganhas ÷ encerradas" />
          </>
        )}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <MiniStat icon={Trophy} tone="success" label="Vendas concluídas" value={s.won} />
        <MiniStat icon={XCircle} tone="danger" label="Vendas perdidas" value={s.lost} />
        <MiniStat icon={CalendarClock} tone="warning" label="Precisam de atenção" value={attention.length} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card className="p-5 xl:col-span-3">
          <h2 className="font-bold">Leads por etapa</h2>
          <p className="text-[13px] text-muted">Distribuição atual {role === "VENDEDOR" ? "do seu funil" : "dos funis"}</p>
          <div className="mt-4">
            <StageChart data={stages} />
          </div>
        </Card>

        <Card className="flex flex-col xl:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5">
            <div>
              <h2 className="font-bold">Precisam de atenção</h2>
              <p className="text-[13px] text-muted">Atrasos, parados ou sem próxima atividade</p>
            </div>
            <Badge tone="warning" className="num">{attention.length}</Badge>
          </div>
          {attention.length === 0 ? (
            <EmptyState icon={Target} title="Tudo em dia" description="Nenhuma oportunidade precisa de atenção agora." />
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {attention.slice(0, 6).map(({ lead, reason, severity }) => (
                <li key={lead.id}>
                  <Link href={`/leads/${lead.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-muted/60">
                    <span className={cn("size-2 shrink-0 rounded-full", severity === 2 ? "bg-ocdt-red" : "bg-ocdt-yellow")} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{lead.company}</p>
                      <p className="truncate text-xs text-muted">{reason}</p>
                    </div>
                    {role !== "VENDEDOR" && <Avatar name={userById(lead.ownerId)!.name} size={24} />}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {role !== "VENDEDOR" && (
        <div className="mt-6 grid gap-6 xl:grid-cols-5">
          <Card className="p-5 xl:col-span-2">
            <h2 className="font-bold">{role === "ADMIN" ? "Comparativo da equipe" : "Desempenho dos vendedores"}</h2>
            <p className="text-[13px] text-muted">Valor vendido x valor em aberto</p>
            <div className="mt-4">
              <TeamChart data={team.map((t) => ({ name: t.user.name.split(" ")[0], vendido: t.wonValue, emAberto: t.openValue }))} />
            </div>
          </Card>
          <Card className="overflow-x-auto xl:col-span-3">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold text-muted">
                  <th className="px-5 py-3">Vendedor</th>
                  <th className="px-3 py-3 text-right">Leads</th>
                  <th className="px-3 py-3 text-right">Abertas</th>
                  <th className="px-3 py-3 text-right">Ganhas</th>
                  <th className="px-3 py-3 text-right">Perdidas</th>
                  <th className="px-3 py-3 text-right">Conversão</th>
                  <th className="px-5 py-3 text-right">Vendido</th>
                </tr>
              </thead>
              <tbody className="num divide-y divide-border">
                {team.map((t) => (
                  <tr key={t.user.id} className="hover:bg-surface-muted/60">
                    <td className="px-5 py-3">
                      <Link href={`/equipe#${t.user.id}`} className="flex items-center gap-2 font-semibold hover:underline">
                        <Avatar name={t.user.name} size={26} />
                        {t.user.name}
                        {!t.user.active && <Badge tone="neutral" className="h-5 text-[10px]">Inativo</Badge>}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-right">{t.total}</td>
                    <td className="px-3 py-3 text-right">{t.open}</td>
                    <td className="px-3 py-3 text-right text-success">{t.won}</td>
                    <td className="px-3 py-3 text-right text-danger">{t.lost}</td>
                    <td className="px-3 py-3 text-right">{formatPercent(t.conversion)}</td>
                    <td className="px-5 py-3 text-right font-semibold">{formatBRL(t.wonValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      <Card className="mt-6">
        <div className="flex items-center justify-between px-5 pt-5">
          <div>
            <h2 className="font-bold">Próximas atividades</h2>
            <p className="text-[13px] text-muted">Ordenadas por prazo</p>
          </div>
          <Link href="/atividades" className="text-sm font-semibold text-brand-text hover:underline">Ver todas</Link>
        </div>
        <ul className="mt-3 divide-y divide-border">
          {nextActs.map((a) => {
            const lead = leadById(a.leadId)!;
            const due = formatDue(a.dueAt, DEMO_TODAY);
            return (
              <li key={a.id}>
                <Link href={`/leads/${lead.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-muted/60">
                  <ActivityIcon type={a.type} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{a.title}</p>
                    <p className="truncate text-xs text-muted">{lead.company} · {lead.fullName}</p>
                  </div>
                  {role !== "VENDEDOR" && <Avatar name={userById(a.assigneeId)!.name} size={24} />}
                  <span className={cn("w-32 text-right text-xs font-semibold", due.late ? "text-danger" : "text-muted")}>{due.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

function MiniStat({ icon: Icon, label, value, tone }: { icon: typeof Trophy; label: string; value: number; tone: "success" | "danger" | "warning" }) {
  const tones = { success: "bg-success-soft text-success", danger: "bg-danger-soft text-danger", warning: "bg-warning-soft text-warning" };
  return (
    <Card className="flex items-center gap-4 p-4">
      <span className={cn("flex size-10 items-center justify-center rounded-xl", tones[tone])}>
        <Icon className="size-5" />
      </span>
      <div>
        <p className="num text-xl font-bold">{value}</p>
        <p className="text-[13px] text-muted">{label}</p>
      </div>
    </Card>
  );
}
