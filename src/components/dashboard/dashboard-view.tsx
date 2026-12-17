"use client";

/*
 * Dashboard (Etapa 10). Todos os números chegam prontos do servidor (getDashboard), já
 * restritos ao escopo do perfil. Este componente só exibe e troca os filtros da URL.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  CircleDollarSign,
  Clock,
  Handshake,
  Layers,
  PhoneOff,
  Receipt,
  Target,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import { useApp } from "@/components/app/role-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { ActivityIcon } from "@/components/activities/activity-icon";
import { PERIODS, type PeriodKey } from "@/lib/dashboard";
import { formatBRL, formatDue, formatPercent } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { DashboardPayload } from "@/server/dashboard/service";
import { StageChart, TeamChart, TrendChart } from "./charts";

const pct = (v: number | null) => (v === null ? "—" : formatPercent(v));
const days = (v: number | null) => (v === null ? "—" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} dias`);

export function DashboardView({ data }: { data: DashboardPayload }) {
  const { role, session } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const { kpis: k, deltas: d } = data;
  const isSeller = role === "VENDEDOR";
  const per = data.period.label.toLowerCase();
  const cmp = data.period.compared ? "vs. período anterior" : undefined;

  function go(next: { periodo?: PeriodKey; vendedor?: string | null }) {
    const params = new URLSearchParams();
    const periodo = next.periodo ?? data.period.key;
    const vendedor = next.vendedor === undefined ? data.sellerId : next.vendedor;
    if (periodo !== "mes") params.set("periodo", periodo);
    if (vendedor && !isSeller) params.set("vendedor", vendedor);
    const qs = params.toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const title = isSeller
    ? `Olá, ${session.name.split(" ")[0]}`
    : data.sellerName
      ? `Desempenho de ${data.sellerName}`
      : role === "ADMIN"
        ? "Visão geral da empresa"
        : "Desempenho da equipe";
  const subtitle = isSeller
    ? "Seu funil, seus resultados e o que precisa da sua atenção."
    : data.sellerName
      ? "Filtrado por vendedor. Limpe o filtro para ver a equipe toda."
      : role === "ADMIN"
        ? "Todos os funis, vendedores e negociações."
        : `${data.sellers.filter((s) => s.active).length} vendedores ativos sob sua gestão.`;

  const filters = (
    <>
      <label className="sr-only" htmlFor="dash-periodo">Período</label>
      <Select id="dash-periodo" className="w-44" value={data.period.key} onChange={(e) => go({ periodo: e.target.value as PeriodKey })} disabled={pending}>
        {Object.entries(PERIODS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </Select>
      {!isSeller && (
        <>
          <label className="sr-only" htmlFor="dash-vendedor">Vendedor</label>
          <Select id="dash-vendedor" className="w-52" value={data.sellerId ?? ""} onChange={(e) => go({ vendedor: e.target.value || null })} disabled={pending}>
            <option value="">Toda a equipe</option>
            {data.sellers.map((s) => <option key={s.id} value={s.id}>{s.name}{s.active ? "" : " (inativo)"}</option>)}
          </Select>
        </>
      )}
    </>
  );

  const won = <KpiCard key="won" icon={Trophy} label="Vendas concluídas" value={String(k.won)} delta={d.won} hint={`${formatBRL(k.wonValue)} · ${per}`} />;
  const lost = <KpiCard key="lost" icon={XCircle} label="Vendas perdidas" value={String(k.lost)} delta={d.lost} goodWhenUp={false} hint={per} />;
  const conv = <KpiCard key="conv" icon={Target} label={isSeller ? "Minha taxa de conversão" : "Taxa de conversão"} value={pct(k.conversion)} delta={d.conversion} deltaUnit=" p.p." hint={`ganhas ÷ encerradas · ${per}`} />;
  const nego = <KpiCard key="nego" icon={Handshake} label="Negociações em andamento" value={String(k.open)} hint={`${formatBRL(k.openValue)} em aberto`} />;

  const kpiRows: ReactNode[][] =
    role === "ADMIN"
      ? [
          [
            <KpiCard key="tl" icon={Users} label="Total de leads" value={String(k.totalLeads)} hint="carteira atual" />,
            <KpiCard key="op" icon={Layers} label="Oportunidades no período" value={String(k.newLeads)} delta={d.newLeads} hint={cmp ?? per} />,
            nego,
            conv,
          ],
          [
            won,
            lost,
            <KpiCard key="tv" icon={CircleDollarSign} label="Valor total das oportunidades" value={formatBRL(k.totalValue)} hint="abertas + encerradas" />,
            <KpiCard key="wv" icon={Receipt} label="Valor vendido" value={formatBRL(k.wonValue)} delta={d.wonValue} hint={`ticket médio ${k.avgTicket === null ? "—" : formatBRL(k.avgTicket)}`} />,
          ],
        ]
      : role === "GESTOR"
        ? [
            [
              <KpiCard key="tl" icon={Users} label={data.sellerName ? "Leads do vendedor" : "Leads da equipe"} value={String(k.totalLeads)} hint={`${k.newLeads} novos · ${per}`} />,
              nego,
              won,
              lost,
            ],
            [
              <KpiCard key="wc" icon={PhoneOff} label="Leads sem contato" value={String(k.withoutContact)} hint="ainda na 1ª etapa do funil" />,
              <KpiCard key="at" icon={AlertTriangle} label="Precisam de acompanhamento" value={String(k.attention)} hint="atrasados, parados ou sem tarefa" />,
              conv,
              <KpiCard key="wv" icon={Receipt} label="Valor vendido" value={formatBRL(k.wonValue)} delta={d.wonValue} hint={per} />,
            ],
          ]
        : [
            [
              <KpiCard key="tl" icon={Users} label="Meus leads" value={String(k.totalLeads)} hint={`${k.newLeads} novos · ${per}`} />,
              nego,
              won,
              lost,
            ],
            [
              conv,
              <KpiCard key="wv" icon={Receipt} label="Valor vendido" value={formatBRL(k.wonValue)} delta={d.wonValue} hint={per} />,
              <KpiCard key="at" icon={AlertTriangle} label="Precisam de atenção" value={String(k.attention)} hint="oportunidades" />,
              <KpiCard key="lt" icon={CalendarClock} label="Tarefas atrasadas" value={String(k.lateTasks)} hint="atividades vencidas" />,
            ],
          ];

  return (
    <div className={cn("transition-opacity", pending && "opacity-60")} aria-busy={pending}>
      <PageHeader title={title} description={subtitle} actions={filters} />

      <p className="-mt-3 mb-4 text-xs text-muted">
        Indicadores de período ({per}): oportunidades, vendas concluídas, perdidas, conversão e valor vendido. Os demais mostram a situação atual.
      </p>

      <div className="grid gap-4">
        {kpiRows.map((row, i) => (
          <div key={i} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{row}</div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5 [&>*]:min-w-0">
        <Card className="p-5 xl:col-span-3">
          <SectionTitle title="Leads por etapa" sub={`Negociações abertas ${isSeller ? "no seu funil" : "nos funis"}, agora`} />
          <div className="mt-4">
            {data.byStage.every((s) => s.count === 0) ? (
              <EmptyState icon={BarChart3} title="Nenhuma negociação aberta" />
            ) : (
              <StageChart data={data.byStage} />
            )}
          </div>
        </Card>

        <Card className="flex flex-col xl:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5">
            <SectionTitle title={isSeller ? "Precisam de atenção" : "Oportunidades que precisam de acompanhamento"} sub="Atrasos, parados ou sem próxima atividade" />
            <Badge tone="warning" className="num">{k.attention}</Badge>
          </div>
          {data.attention.length === 0 ? (
            <EmptyState icon={Target} title="Tudo em dia" description="Nenhuma oportunidade precisa de atenção agora." />
          ) : (
            <ul className="mt-3 divide-y divide-border" aria-label="Oportunidades que precisam de atenção">
              {data.attention.map((a) => (
                <li key={a.leadId}>
                  <Link href={`/leads/${a.leadId}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-muted/60">
                    <span className={cn("size-2 shrink-0 rounded-full", a.severity === 2 ? "bg-ocdt-red" : "bg-ocdt-yellow")} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{a.title}</p>
                      <p className="truncate text-xs text-muted">{a.reason}</p>
                    </div>
                    {!isSeller && <Avatar name={a.ownerName} size={24} />}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {!isSeller && !data.sellerId && (
        <div className="mt-6 grid gap-6 2xl:grid-cols-5 [&>*]:min-w-0">
          <Card className="p-5 2xl:col-span-2">
            <SectionTitle title={role === "ADMIN" ? "Comparativo da equipe" : "Desempenho dos vendedores"} sub={`Vendido (${per}) x em aberto (agora)`} />
            <div className="mt-4">
              <TeamChart data={data.team.map((t) => ({ name: t.name.split(" ")[0], vendido: t.wonValue, emAberto: t.openValue }))} />
            </div>
          </Card>
          <Card className="overflow-x-auto 2xl:col-span-3">
            <div className="px-5 pt-5">
              <SectionTitle title="Desempenho individual" sub={`Período: ${per}. Clique no vendedor para filtrar o dashboard.`} />
            </div>
            <table className="mt-3 w-full min-w-[720px] text-sm" aria-label="Desempenho individual">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold text-muted">
                  <th className="px-5 py-3">Vendedor</th>
                  <th className="px-3 py-3 text-right">Leads</th>
                  <th className="px-3 py-3 text-right">Novos</th>
                  <th className="px-3 py-3 text-right">Abertas</th>
                  <th className="px-3 py-3 text-right">Ganhas</th>
                  <th className="px-3 py-3 text-right">Perdidas</th>
                  <th className="px-3 py-3 text-right">Conversão</th>
                  <th className="px-3 py-3 text-right">Atenção</th>
                  <th className="px-5 py-3 text-right">Vendido</th>
                </tr>
              </thead>
              <tbody className="num divide-y divide-border">
                {data.team.map((t) => (
                  <tr key={t.id} className="hover:bg-surface-muted/60">
                    <td className="px-5 py-3">
                      <button type="button" onClick={() => go({ vendedor: t.id })} className="flex items-center gap-2 font-semibold whitespace-nowrap hover:underline">
                        <Avatar name={t.name} size={26} />
                        {t.name}
                        {!t.active && <Badge tone="neutral" className="h-5 text-[10px]">Inativo</Badge>}
                      </button>
                    </td>
                    <td className="px-3 py-3 text-right">{t.total}</td>
                    <td className="px-3 py-3 text-right">{t.newLeads}</td>
                    <td className="px-3 py-3 text-right">{t.open}</td>
                    <td className="px-3 py-3 text-right text-success">{t.won}</td>
                    <td className="px-3 py-3 text-right text-danger">{t.lost}</td>
                    <td className="px-3 py-3 text-right">{pct(t.conversion)}</td>
                    <td className={cn("px-3 py-3 text-right", t.attention > 0 && "font-semibold text-warning")}>{t.attention}</td>
                    <td className="px-5 py-3 text-right font-semibold">{formatBRL(t.wonValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-5 [&>*]:min-w-0">
        <Card className="p-5 xl:col-span-3">
          <SectionTitle title="Vendas nos últimos 6 meses" sub="Valor vendido por mês de fechamento" />
          <div className="mt-4">
            <TrendChart data={data.trend} />
          </div>
          <p className="mt-2 text-xs text-muted">
            Ciclo médio de venda ({per}): <span className="num font-semibold text-ink">{days(k.avgCycleDays)}</span>
            <Clock className="ml-1 inline size-3.5 align-[-2px]" aria-hidden />
          </p>
        </Card>
        <Card className="p-5 xl:col-span-2">
          <SectionTitle title="Motivos de perda" sub={per} />
          {data.lossReasons.length === 0 ? (
            <EmptyState icon={XCircle} title="Nenhuma venda perdida" description="Nenhuma perda registrada no período." />
          ) : (
            <ul className="mt-4 space-y-3" aria-label="Motivos de perda">
              {data.lossReasons.map((r) => {
                const max = data.lossReasons[0].count;
                return (
                  <li key={r.name}>
                    <div className="flex justify-between text-sm">
                      <span>{r.name}</span>
                      <span className="num font-semibold">{r.count}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-surface-muted">
                      <div className="h-2 rounded-full bg-ocdt-red" style={{ width: `${(r.count / max) * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-6 overflow-x-auto">
        <div className="px-5 pt-5">
          <SectionTitle title="Resultados por origem" sub={`Quais canais trazem leads e vendas · ${per}`} />
        </div>
        {data.bySource.length === 0 ? (
          <EmptyState icon={BarChart3} title="Sem movimento no período" />
        ) : (
          <table className="mt-3 w-full min-w-[640px] text-sm" aria-label="Resultados por origem">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold text-muted">
                <th className="px-5 py-3">Origem</th>
                <th className="px-3 py-3 text-right">Novos leads</th>
                <th className="px-3 py-3 text-right">Ganhas</th>
                <th className="px-3 py-3 text-right">Perdidas</th>
                <th className="px-3 py-3 text-right">Conversão</th>
                <th className="px-3 py-3 text-right">Em aberto</th>
                <th className="px-5 py-3 text-right">Vendido</th>
              </tr>
            </thead>
            <tbody className="num divide-y divide-border">
              {data.bySource.map((s) => (
                <tr key={s.name}>
                  <td className="px-5 py-3 font-semibold">{s.name}</td>
                  <td className="px-3 py-3 text-right">{s.newLeads}</td>
                  <td className="px-3 py-3 text-right text-success">{s.won}</td>
                  <td className="px-3 py-3 text-right text-danger">{s.lost}</td>
                  <td className="px-3 py-3 text-right">{pct(s.conversion)}</td>
                  <td className="px-3 py-3 text-right">{formatBRL(s.openValue)}</td>
                  <td className="px-5 py-3 text-right font-semibold">{formatBRL(s.wonValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card className="mt-6">
        <div className="flex items-center justify-between px-5 pt-5">
          <SectionTitle title="Próximas atividades" sub="Ordenadas por prazo" />
          <Link href="/atividades" className="text-sm font-semibold text-brand-text hover:underline">Ver todas</Link>
        </div>
        {data.nextActivities.length === 0 ? (
          <EmptyState icon={CalendarClock} title="Nenhuma atividade pendente" />
        ) : (
          <ul className="mt-3 divide-y divide-border" aria-label="Próximas atividades">
            {data.nextActivities.map((a) => {
              const due = formatDue(a.dueAt, data.now);
              return (
                <li key={a.id}>
                  <Link href={`/leads/${a.leadId}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-muted/60">
                    <ActivityIcon type={a.type} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{a.title}</p>
                      <p className="truncate text-xs text-muted">{a.leadTitle}{a.contact ? ` · ${a.contact}` : ""}</p>
                    </div>
                    {!isSeller && <Avatar name={a.assigneeName} size={24} />}
                    <span className={cn("w-32 text-right text-xs font-semibold", due.late ? "text-danger" : "text-muted")}>{due.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div>
      <h2 className="font-bold">{title}</h2>
      {sub && <p className="text-[13px] text-muted">{sub}</p>}
    </div>
  );
}
