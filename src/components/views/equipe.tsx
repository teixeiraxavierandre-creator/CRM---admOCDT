"use client";

import Link from "next/link";
import { RoleGate } from "@/components/app/restricted";
import { useApp } from "@/components/app/role-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { needsAttention, openActivities, summarize } from "@/lib/metrics";
import { dayDiff, formatBRL, formatPercent, formatRelative } from "@/lib/format";

export function TeamView() {
  return (
    <RoleGate allow={["ADMIN", "GESTOR"]}>
      <Team />
    </RoleGate>
  );
}

function Team() {
  const { ws, sellers } = useApp();
  const leads = ws.leads;

  return (
    <>
      <PageHeader title="Equipe" description="Resultado individual de cada vendedor." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sellers.map((s) => {
          const mine = leads.filter((l) => l.ownerId === s.id);
          const m = summarize(mine);
          const late = openActivities(mine, ws.activities).filter((a) => dayDiff(a.dueAt, ws.now) < 0).length;
          const attention = needsAttention(mine, ws.activities, ws.now).length;
          return (
            <Card key={s.id} id={s.id} className="flex flex-col gap-4 p-5">
              <div className="flex items-center gap-3">
                <Avatar name={s.name} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-bold">
                    {s.name} {!s.active && <Badge tone="neutral" className="h-5 text-[10px]">Inativo</Badge>}
                  </p>
                  <p className="text-xs text-muted">{s.jobTitle ?? "Vendedor"} · {s.lastLoginAt ? `último acesso ${formatRelative(s.lastLoginAt, ws.now)}` : "nunca acessou"}</p>
                </div>
              </div>
              <dl className="num grid grid-cols-3 gap-3 text-center">
                <Stat label="Abertas" value={String(m.open)} />
                <Stat label="Ganhas" value={String(m.won)} className="text-success" />
                <Stat label="Perdidas" value={String(m.lost)} className="text-danger" />
              </dl>
              <div className="num grid grid-cols-2 gap-3 rounded-xl bg-surface-muted p-3 text-sm">
                <span className="text-muted">Vendido</span>
                <span className="text-right font-bold">{formatBRL(m.wonValue)}</span>
                <span className="text-muted">Em aberto</span>
                <span className="text-right font-semibold">{formatBRL(m.openValue)}</span>
                <span className="text-muted">Conversão</span>
                <span className="text-right font-semibold">{formatPercent(m.conversion)}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {late > 0 && <Badge tone="danger">{late} atividade{late > 1 ? "s" : ""} atrasada{late > 1 ? "s" : ""}</Badge>}
                {attention > 0 && <Badge tone="warning">{attention} precisam de atenção</Badge>}
                {late === 0 && attention === 0 && <Badge tone="success">Carteira em dia</Badge>}
              </div>
              <div className="mt-auto flex flex-wrap gap-4 text-sm font-semibold text-brand-text">
                <Link href="/funil" className="hover:underline">Ver funil →</Link>
                {mine.length > 0 && <Link href={`/leads?owner=${s.id}`} className="hover:underline">Leads / transferir carteira →</Link>}
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="rounded-xl border border-border py-2">
      <dd className={`text-xl font-bold ${className ?? ""}`}>{value}</dd>
      <dt className="text-xs text-muted">{label}</dt>
    </div>
  );
}
